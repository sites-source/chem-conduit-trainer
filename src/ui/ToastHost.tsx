/** T4-3 微提示容器：2.5 秒自動消失、pointer-events:none，不擋 3D 操作。 */
import { useUi } from './uiStore';

const ICON = { pass: '✓', warn: '!', fail: '✕' } as const;

export function ToastHost() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div className="toast-host" role="status" aria-live="polite" data-testid="toast-host">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          <span className={`sev sev--${t.tone}`}>{ICON[t.tone]}</span>
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
