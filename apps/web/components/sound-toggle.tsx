"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { sound } from "@/lib/sound";

/** Переключатель звука §4.9: один видимый контроль, состояние в localStorage. */
export function SoundToggle() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(sound.isEnabled());
  }, []);

  const toggle = () => {
    sound.toggle();
    setEnabled(sound.isEnabled());
  };

  return (
    <button
      type="button"
      className="icon-btn sound-toggle"
      aria-pressed={enabled}
      aria-label={enabled ? "Звук включён, выключить" : "Звук выключен, включить"}
      title={enabled ? "Звук включён" : "Звук выключен"}
      onClick={toggle}
    >
      {enabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      <span className="sound-label">Звук</span>
    </button>
  );
}
