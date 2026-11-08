export function Fit({ value }: { value: any }) {
  return value === undefined || value === "" ? (
    <span className="muted">Chưa đánh giá</span>
  ) : (
    <div
      className={`fit ${Number(value) >= 80 ? "high" : Number(value) >= 60 ? "medium" : "low"}`}
    >
      <b>{value}%</b>
      <span>
        <i style={{ width: `${value}%` }} />
      </span>
    </div>
  );
}
