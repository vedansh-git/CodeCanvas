// StdinPanel.jsx — Input box for user to provide stdin before running code
import React from "react";
import "./StdinPanel.css";

export default function StdinPanel({ stdin, onChange }) {
  return (
    <div className="stdin">
      <div className="stdin__header">
        <span>? stdin</span>
        <span className="stdin__hint">Input for your program (e.g. for input(), scanf, Scanner)</span>
      </div>
      <textarea
        className="stdin__box"
        value={stdin}
        onChange={(e) => onChange(e.target.value)}
        placeholder={"Enter program input here...\nExample:\n5\nAlice\n10 20"}
        spellCheck={false}
      />
    </div>
  );
}
