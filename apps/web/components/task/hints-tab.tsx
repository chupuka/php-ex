"use client";

import { ChevronRight, Lightbulb } from "lucide-react";

/* Вкладка «Подсказки» (вынесено из nx-task-layout). */
export interface HintView {
  level: number;
  cost: number;
  purchased: boolean;
  text: string | null;
}

export function HintsTab({
  guest,
  hints,
  confirmLevel,
  hintBusy,
  onOpenHint,
  onConfirmHint,
  onCancelHint,
}: {
  guest: boolean;
  hints: HintView[];
  confirmLevel: number | null;
  hintBusy: boolean;
  onOpenHint: (hint: HintView) => void;
  onConfirmHint: () => void;
  onCancelHint: () => void;
}) {
  if (guest) {
    return (
      <div className="nx-hint-wrap nx-panel-section">
        <p className="nx-hint-note">Подсказки доступны после входа в аккаунт.</p>
      </div>
    );
  }
  return (
    <div className="nx-hint-wrap nx-panel-section">
      {hints.length === 0 ? <p className="nx-hint-note">Для этой задачи подсказок пока нет.</p> : null}
      {hints.map((hint) => (
        <div key={hint.level} className="nx-hint-item">
          <button className="nx-hint-trigger" type="button" onClick={() => onOpenHint(hint)} aria-expanded={hint.purchased || confirmLevel === hint.level}>
            <Lightbulb size={15} /> <span>Подсказка {hint.level}</span> <ChevronRight size={14} />
          </button>
          {hint.text ? <p className="nx-hint-content">{hint.text}</p> : null}
        </div>
      ))}
      {confirmLevel !== null ? (
        <div className="nx-hint-confirm" role="group" aria-label="Подтверждение списания">
          <span>Списать {hints.find((item) => item.level === confirmLevel)?.cost} очков?</span>
          <button className="nx-btn nx-btn-primary" type="button" onClick={onConfirmHint} disabled={hintBusy}>Да, показать</button>
          <button className="nx-btn" type="button" onClick={onCancelHint} disabled={hintBusy}>Отмена</button>
        </div>
      ) : null}
    </div>
  );
}
