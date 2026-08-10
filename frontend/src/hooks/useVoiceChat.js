// ============================================================
// useVoiceChat.js — Discord-style WebRTC Open Mic Voice Chat Hook
// ============================================================

import { useState, useEffect, useRef, useCallback } from "react";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

export function useVoiceChat(socketRef, roomId, users = []) {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted]         = useState(false);
  const [isDeafened, setIsDeafened]   = useState(false);
  
  // Voice metadata for all room users: { [socketId]: { isMuted, isDeafened, isJoined, isSpeaking } }
  const [voiceStates, setVoiceStates] = useState({});

  const localStreamRef   = useRef(null);
  const peersRef         = useRef(new Map()); // Map<socketId, { pc: RTCPeerConnection, audioEl: HTMLAudioElement }>
  const audioContextRef  = useRef(null);
  const analyserRef      = useRef(null);
  const animFrameRef     = useRef(null);
  const isSpeakingRef    = useRef(false);

  // ── Helper: Get or Create Peer Connection ─────────────────
  const createPeerConnection = useCallback((targetSocketId) => {
    if (peersRef.current.has(targetSocketId)) {
      return peersRef.current.get(targetSocketId).pc;
    }

    console.log(`[Voice] Creating RTCPeerConnection to: ${targetSocketId}`);
    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Create a hidden audio element to play remote stream
    const audioEl = new Audio();
    audioEl.autoplay = true;
    audioEl.volume = isDeafened ? 0 : 1;

    // Attach local stream tracks to PC
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // Handle remote track (audio stream from peer)
    pc.ontrack = (event) => {
      console.log(`[Voice] Received remote audio track from: ${targetSocketId}`);
      if (event.streams && event.streams[0]) {
        audioEl.srcObject = event.streams[0];
      }
    };

    // Send ICE candidates to target peer via socket
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit("webrtc:signal", {
          toSocketId: targetSocketId,
          signalData: { type: "candidate", candidate: event.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[Voice] Connection state with ${targetSocketId}: ${pc.connectionState}`);
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        removePeer(targetSocketId);
      }
    };

    peersRef.current.set(targetSocketId, { pc, audioEl });
    return pc;
  }, [isDeafened, socketRef]);

  // ── Helper: Remove Peer Connection ────────────────────────
  const removePeer = useCallback((targetSocketId) => {
    if (peersRef.current.has(targetSocketId)) {
      const { pc, audioEl } = peersRef.current.get(targetSocketId);
      pc.close();
      audioEl.pause();
      audioEl.srcObject = null;
      peersRef.current.delete(targetSocketId);
      console.log(`[Voice] Removed peer connection for: ${targetSocketId}`);
    }
  }, []);

  // ── Initiate Offer to target peer ──────────────────────────
  const callPeer = useCallback(async (targetSocketId) => {
    try {
      const pc = createPeerConnection(targetSocketId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socketRef.current?.emit("webrtc:signal", {
        toSocketId: targetSocketId,
        signalData: { type: "offer", offer },
      });
    } catch (err) {
      console.error(`[Voice] Error creating offer to ${targetSocketId}:`, err);
    }
  }, [createPeerConnection, socketRef]);

  // ── Handle incoming WebRTC signaling ───────────────────────
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleSignal = async ({ fromSocketId, signalData }) => {
      try {
        if (signalData.type === "offer") {
          console.log(`[Voice] Received offer from ${fromSocketId}`);
          const pc = createPeerConnection(fromSocketId);
          await pc.setRemoteDescription(new RTCSessionDescription(signalData.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          socket.emit("webrtc:signal", {
            toSocketId: fromSocketId,
            signalData: { type: "answer", answer },
          });
        } else if (signalData.type === "answer") {
          console.log(`[Voice] Received answer from ${fromSocketId}`);
          const peer = peersRef.current.get(fromSocketId);
          if (peer) {
            await peer.pc.setRemoteDescription(new RTCSessionDescription(signalData.answer));
          }
        } else if (signalData.type === "candidate") {
          const peer = peersRef.current.get(fromSocketId);
          if (peer && signalData.candidate) {
            await peer.pc.addIceCandidate(new RTCIceCandidate(signalData.candidate));
          }
        }
      } catch (err) {
        console.error(`[Voice] Error handling signal from ${fromSocketId}:`, err);
      }
    };

    const handleStateUpdate = ({ socketId, isMuted: m, isDeafened: d, isJoined: j }) => {
      setVoiceStates((prev) => ({
        ...prev,
        [socketId]: { ...prev[socketId], isMuted: m, isDeafened: d, isJoined: j },
      }));

      // If a peer joined voice and we are also in voice, call them!
      if (j && isConnected && socketId !== socket.id) {
        callPeer(socketId);
      }
    };

    const handleSpeakingUpdate = ({ socketId, isSpeaking: spk }) => {
      setVoiceStates((prev) => ({
        ...prev,
        [socketId]: { ...prev[socketId], isSpeaking: spk },
      }));
    };

    const handleUserLeft = ({ users: currentUsers }) => {
      const activeIds = new Set(currentUsers.map((u) => u.socketId));
      for (const socketId of peersRef.current.keys()) {
        if (!activeIds.has(socketId)) {
          removePeer(socketId);
        }
      }
    };

    socket.on("webrtc:signal", handleSignal);
    socket.on("voice:state-update", handleStateUpdate);
    socket.on("voice:speaking-update", handleSpeakingUpdate);
    socket.on("user-left", handleUserLeft);

    return () => {
      socket.off("webrtc:signal", handleSignal);
      socket.off("voice:state-update", handleStateUpdate);
      socket.off("voice:speaking-update", handleSpeakingUpdate);
      socket.off("user-left", handleUserLeft);
    };
  }, [socketRef, isConnected, callPeer, createPeerConnection, removePeer]);

  // ── Voice Activity Detection (VAD) ─────────────────────────
  const startVAD = useCallback((stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let silenceTimer = null;

      const checkVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const average = sum / dataArray.length;

        // Volume threshold for active speaking (e.g. > 12)
        const currentlySpeaking = average > 12;

        if (currentlySpeaking !== isSpeakingRef.current) {
          if (currentlySpeaking) {
            clearTimeout(silenceTimer);
            isSpeakingRef.current = true;
            socketRef.current?.emit("voice:speaking", { roomId, isSpeaking: true });
            setVoiceStates((prev) => ({
              ...prev,
              [socketRef.current?.id]: { ...prev[socketRef.current?.id], isSpeaking: true },
            }));
          } else {
            // Debounce silence so speaking indicator doesn't flicker
            silenceTimer = setTimeout(() => {
              isSpeakingRef.current = false;
              socketRef.current?.emit("voice:speaking", { roomId, isSpeaking: false });
              setVoiceStates((prev) => ({
                ...prev,
                [socketRef.current?.id]: { ...prev[socketRef.current?.id], isSpeaking: false },
              }));
            }, 300);
          }
        }

        animFrameRef.current = requestAnimationFrame(checkVolume);
      };

      checkVolume();
    } catch (err) {
      console.warn("[Voice] VAD setup error:", err);
    }
  }, [roomId, socketRef]);

  const stopVAD = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
    analyserRef.current = null;
    isSpeakingRef.current = false;
  }, []);

  // ── Join Voice Channel ─────────────────────────────────────
  const joinVoice = useCallback(async () => {
    try {
      console.log("[Voice] Requesting microphone access...");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      localStreamRef.current = stream;
      setIsConnected(true);
      setIsMuted(false);

      // Start VAD volume monitor
      startVAD(stream);

      // Emit state change to room
      socketRef.current?.emit("voice:state-change", {
        roomId,
        isMuted: false,
        isDeafened,
        isJoined: true,
      });

      setVoiceStates((prev) => ({
        ...prev,
        [socketRef.current?.id]: { isMuted: false, isDeafened, isJoined: true, isSpeaking: false },
      }));

      // Initiate calls to all existing users in the room
      users.forEach((u) => {
        if (u.socketId !== socketRef.current?.id) {
          callPeer(u.socketId);
        }
      });
    } catch (err) {
      console.error("[Voice] Microphone permission denied or error:", err);
      alert("Could not access microphone for Live Voice Coding. Please check your browser permissions.");
    }
  }, [roomId, socketRef, users, callPeer, startVAD, isDeafened]);

  // ── Leave Voice Channel ────────────────────────────────────
  const leaveVoice = useCallback(() => {
    console.log("[Voice] Leaving voice channel...");

    stopVAD();

    // Stop mic tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    // Close all peer connections
    for (const socketId of peersRef.current.keys()) {
      removePeer(socketId);
    }

    setIsConnected(false);
    setIsMuted(false);

    socketRef.current?.emit("voice:state-change", {
      roomId,
      isMuted: false,
      isDeafened,
      isJoined: false,
    });

    setVoiceStates((prev) => ({
      ...prev,
      [socketRef.current?.id]: { isMuted: false, isDeafened, isJoined: false, isSpeaking: false },
    }));
  }, [roomId, socketRef, stopVAD, removePeer, isDeafened]);

  // ── Toggle Mute Microphone ──────────────────────────────────
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;

    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    if (audioTrack) {
      const nextMute = audioTrack.enabled; // Toggle enabled state
      audioTrack.enabled = !nextMute;
      setIsMuted(nextMute);

      socketRef.current?.emit("voice:state-change", {
        roomId,
        isMuted: nextMute,
        isDeafened,
        isJoined: isConnected,
      });

      setVoiceStates((prev) => ({
        ...prev,
        [socketRef.current?.id]: { ...prev[socketRef.current?.id], isMuted: nextMute },
      }));
    }
  }, [isConnected, isDeafened, roomId, socketRef]);

  // ── Toggle Deafen (Mute incoming audio) ─────────────────────
  const toggleDeafen = useCallback(() => {
    const nextDeafen = !isDeafened;
    setIsDeafened(nextDeafen);

    // Mute or unmute all remote peer audio elements
    peersRef.current.forEach(({ audioEl }) => {
      audioEl.volume = nextDeafen ? 0 : 1;
    });

    socketRef.current?.emit("voice:state-change", {
      roomId,
      isMuted,
      isDeafened: nextDeafen,
      isJoined: isConnected,
    });

    setVoiceStates((prev) => ({
      ...prev,
      [socketRef.current?.id]: { ...prev[socketRef.current?.id], isDeafened: nextDeafen },
    }));
  }, [isConnected, isMuted, isDeafened, roomId, socketRef]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopVAD();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      peersRef.current.forEach(({ pc, audioEl }) => {
        pc.close();
        audioEl.pause();
      });
      peersRef.current.clear();
    };
  }, [stopVAD]);

  return {
    isConnected,
    isMuted,
    isDeafened,
    voiceStates,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleDeafen,
  };
}
