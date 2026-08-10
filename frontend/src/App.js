// ============================================================
// App.js — Root component; decides which screen to show
// ============================================================

import React, { useState } from "react";
import Lobby from "./components/Lobby";
import EditorRoom from "./components/EditorRoom";
import { AuthProvider } from "./context/AuthContext";
import { GoogleOAuthProvider } from "@react-oauth/google";

const GOOGLE_CLIENT_ID =
  process.env.REACT_APP_GOOGLE_CLIENT_ID ||
  "226111677839-le7bsj0h6uersmqj247j9bq4m06degn6.apps.googleusercontent.com";

function MainContent() {
  // session holds { roomId, username } once the user joins
  const [session, setSession] = useState(null);

  function handleJoin(roomId, username) {
    setSession({ roomId, username });
  }

  function handleLeave() {
    setSession(null);
  }

  return session ? (
    <EditorRoom
      roomId={session.roomId}
      username={session.username}
      onLeave={handleLeave}
    />
  ) : (
    <Lobby onJoin={handleJoin} />
  );
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <MainContent />
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
