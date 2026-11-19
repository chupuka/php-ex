/** Фон патча v1.1: сплошной --bg и одна статическая текстура точек. */
export function AmbientBackground() {
  return (
    <div className="bg-layer" aria-hidden="true">
      <div className="bg-dots" />
    </div>
  );
}
