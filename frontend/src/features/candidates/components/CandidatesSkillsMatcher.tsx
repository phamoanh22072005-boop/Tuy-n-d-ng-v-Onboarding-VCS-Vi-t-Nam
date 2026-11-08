import { useState } from "react";
import {
  Target,
  CheckCircle2,
  Plus,
  X,
  Download,
  Eye,
  Sliders,
} from "lucide-react";
import type { RecordItem } from "../../../shared/domain";
import { Avatar } from "../../../components/ui/Avatar";
import { Badge } from "../../../components/ui/Badge";
import { Fit } from "../../../components/FitScore";
import {
  POPULAR_SKILL_CATEGORIES,
  calculateCandidateMatch,
} from "../lib/candidate-helpers";

export function CandidatesSkillsMatcher({
  candidates,
  selectedSkills,
  onSelectSkills,
  onViewCandidate,
}: {
  candidates: RecordItem[];
  selectedSkills: string[];
  onSelectSkills: (skills: string[]) => void;
  onViewCandidate: (candidate: RecordItem) => void;
  onEditCandidate: (candidate: RecordItem) => void;
}) {
  const [customSkillInput, setCustomSkillInput] = useState("");
  const [minMatch, setMinMatch] = useState<number>(0);

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      onSelectSkills(selectedSkills.filter((s) => s !== skill));
    } else {
      onSelectSkills([...selectedSkills, skill]);
    }
  };

  const addCustomSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customSkillInput.trim();
    if (trimmed && !selectedSkills.includes(trimmed)) {
      onSelectSkills([...selectedSkills, trimmed]);
      setCustomSkillInput("");
    }
  };

  // Rank candidates by match rate against selectedSkills
  const rankedCandidates = candidates
    .map((c) => {
      const match = calculateCandidateMatch(c, selectedSkills);
      return { candidate: c, ...match };
    })
    .filter((item) => item.matchRate >= minMatch)
    .sort((a, b) => b.matchRate - a.matchRate);

  return (
    <div className="skills-matcher-dashboard">
      {/* Skill Selection Control Center */}
      <div className="skills-control-hub">
        <div className="hub-header">
          <div className="hub-title-group">
            <div className="hub-icon-pill">
              <Target size={18} />
            </div>
            <div>
              <h3>Đối chiếu & Tuyển dụng theo Kỹ năng (Skills-First ATS)</h3>
              <p>Chọn các kỹ năng trọng tâm để tự động phân tích và xếp hạng độ tương thích của ứng viên</p>
            </div>
          </div>

          {selectedSkills.length > 0 && (
            <div className="hub-quick-meta">
              <span className="selected-count-tag">
                Đã chọn <strong>{selectedSkills.length}</strong> kỹ năng mục tiêu
              </span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onSelectSkills([])}
              >
                Xóa tất cả
              </button>
            </div>
          )}
        </div>

        {/* Custom Skill Input */}
        <form onSubmit={addCustomSkill} className="custom-skill-form">
          <input
            type="text"
            placeholder="Nhập kỹ năng tùy chỉnh (ví dụ: Next.js, GraphQL, Kubernetes, v.v.)..."
            value={customSkillInput}
            onChange={(e) => setCustomSkillInput(e.target.value)}
            aria-label="Thêm kỹ năng tùy chọn"
          />
          <button type="submit" className="btn primary" disabled={!customSkillInput.trim()}>
            <Plus size={15} />
            <span>Thêm kỹ năng</span>
          </button>
        </form>

        {/* Selected skills cloud */}
        {selectedSkills.length > 0 && (
          <div className="active-hunting-skills">
            <span className="hunting-title">Kỹ năng đang săn lùng:</span>
            <div className="hunting-chips">
              {selectedSkills.map((skill) => (
                <span key={skill} className="hunting-chip">
                  <CheckCircle2 size={13} className="check-icon" />
                  {skill}
                  <button
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    aria-label={`Bỏ chọn ${skill}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Popular skill categories pills */}
        <div className="skill-categories-palette">
          {POPULAR_SKILL_CATEGORIES.map((cat) => (
            <div key={cat.name} className="skill-category-group">
              <span className="category-group-name">{cat.name}:</span>
              <div className="category-pills">
                {cat.skills.map((skill) => {
                  const isSelected = selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      className={`preset-skill-pill ${isSelected ? "selected" : ""}`}
                      onClick={() => toggleSkill(skill)}
                    >
                      {isSelected ? <CheckCircle2 size={12} /> : <Plus size={12} />}
                      <span>{skill}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Match Threshold Filter */}
        {selectedSkills.length > 0 && (
          <div className="match-threshold-bar">
            <span className="threshold-label">
              <Sliders size={14} />
              Ngưỡng tương thích tối thiểu:
            </span>
            <div className="threshold-presets">
              <button
                type="button"
                className={`threshold-btn ${minMatch === 0 ? "active" : ""}`}
                onClick={() => setMinMatch(0)}
              >
                Tất cả ({rankedCandidates.length})
              </button>
              <button
                type="button"
                className={`threshold-btn ${minMatch === 50 ? "active" : ""}`}
                onClick={() => setMinMatch(50)}
              >
                ≥ 50% Phù hợp
              </button>
              <button
                type="button"
                className={`threshold-btn ${minMatch === 75 ? "active" : ""}`}
                onClick={() => setMinMatch(75)}
              >
                ≥ 75% Xuất sắc
              </button>
              <button
                type="button"
                className={`threshold-btn ${minMatch === 100 ? "active" : ""}`}
                onClick={() => setMinMatch(100)}
              >
                100% Hoàn hảo
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Candidates Match Results Grid */}
      <div className="skills-match-results">
        <div className="results-header">
          <h4>
            Kết quả xếp hạng năng lực ({rankedCandidates.length} ứng viên)
          </h4>
          {selectedSkills.length === 0 && (
            <span className="hint-text">
              Hãy chọn ít nhất 1 kỹ năng ở bảng trên để xem tỷ lệ khớp chính xác.
            </span>
          )}
        </div>

        {rankedCandidates.length === 0 ? (
          <div className="empty-skills-state">
            <Target size={36} className="empty-icon" />
            <p>Không có ứng viên nào đạt ngưỡng tương thích {minMatch}% với các kỹ năng đã chọn.</p>
            <button className="btn" onClick={() => setMinMatch(0)}>
              Xem tất cả ứng viên
            </button>
          </div>
        ) : (
          <div className="skills-candidate-cards-grid">
            {rankedCandidates.map(({ candidate: c, matchRate, matched, missing, extra }) => {
              const rateColor =
                matchRate >= 80 ? "rate-high" : matchRate >= 50 ? "rate-medium" : "rate-low";

              return (
                <div key={c.id} className="skill-match-card">
                  {/* Card Header */}
                  <div className="card-header-flex">
                    <div className="avatar-meta">
                      <Avatar name={c.data.name || "VCS"} />
                      <div>
                        <button
                          type="button"
                          className="candidate-name-link"
                          onClick={() => onViewCandidate(c)}
                        >
                          {c.data.name || c.code}
                        </button>
                        <div className="code-pos">
                          <span className="code">{c.code}</span>
                          <span className="bullet">•</span>
                          <span className="pos">{c.data.position || "Chưa rõ vị trí"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Match Badge */}
                    {selectedSkills.length > 0 && (
                      <div className={`match-gauge-badge ${rateColor}`}>
                        <span className="gauge-score">{matchRate}%</span>
                        <span className="gauge-label">Khớp kỹ năng</span>
                      </div>
                    )}
                  </div>

                  {/* Visual Match Bar */}
                  {selectedSkills.length > 0 && (
                    <div className="match-progress-bar-wrap">
                      <div
                        className={`match-progress-bar ${rateColor}`}
                        style={{ width: `${matchRate}%` }}
                      />
                    </div>
                  )}

                  {/* Skills Breakdown */}
                  <div className="skills-breakdown-section">
                    {/* Matched skills */}
                    {matched.length > 0 && (
                      <div className="skill-group-row">
                        <span className="group-label green">Kỹ năng đáp ứng ({matched.length}):</span>
                        <div className="skill-chips-row">
                          {matched.map((s) => (
                            <span key={s} className="matched-skill-chip">
                              <CheckCircle2 size={11} />
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Missing skills */}
                    {missing.length > 0 && (
                      <div className="skill-group-row">
                        <span className="group-label amber">Còn thiếu ({missing.length}):</span>
                        <div className="skill-chips-row">
                          {missing.map((s) => (
                            <span key={s} className="missing-skill-chip">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Extra candidate skills */}
                    {extra.length > 0 && (
                      <div className="skill-group-row">
                        <span className="group-label blue">Kỹ năng bổ sung:</span>
                        <div className="skill-chips-row">
                          {extra.slice(0, 4).map((s) => (
                            <span key={s} className="extra-skill-chip">
                              {s}
                            </span>
                          ))}
                          {extra.length > 4 && (
                            <span className="extra-skill-chip more">
                              +{extra.length - 4}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Meta & Actions Footer */}
                  <div className="card-footer-meta">
                    <div className="meta-pills">
                      <Badge status={c.status} />
                      <div className="mini-fit">
                        <Fit value={c.data.fit} />
                      </div>
                    </div>

                    <div className="actions-cluster">
                      {c.data.cvFile && (
                        <a
                          href={`/api/files/${c.data.cvFile}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm"
                          title="Tải CV ứng viên"
                        >
                          <Download size={13} />
                          <span>CV</span>
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm primary"
                        onClick={() => onViewCandidate(c)}
                      >
                        <Eye size={13} />
                        <span>Xem chi tiết</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
