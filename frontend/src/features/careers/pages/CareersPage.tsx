import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  Search,
  ChevronRight,
  Plus,
  Clock,
  CheckCircle2,
  X,
  MapPin,
  ExternalLink,
  Building2,
  Send,
  Sparkles,
  Check,
  Award,
  Tag,
  SlidersHorizontal,
  Zap,
  Code2,
} from "lucide-react";
import { api } from "../../../lib/api";
import { departments, location, type RecordItem } from "../../../shared/domain";
import {
  getJobSkillsData,
  calcSkillMatch,
  POPULAR_SKILL_TAGS,
  MATCHER_SUGGESTIONS,
} from "../lib/skills";
import { Brand } from "../../../components/Brand";
import { DepartmentSelect } from "../components/DepartmentSelect";
import { Loading } from "../../../components/ui/Loading";
import { date } from "../../../lib/format";
import { Empty } from "../../../components/ui/Empty";
import { Modal } from "../../../components/ui/Modal";
import { ApplicationForm } from "../components/ApplicationForm";

export function Careers() {
  const [jobs, setJobs] = useState<RecordItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [selectedSkill, setSelectedSkill] = useState("Tất cả");
  const [candidateSkills, setCandidateSkills] = useState<string[]>([]);
  const [onlyMatched, setOnlyMatched] = useState(false);
  const [showMatcher, setShowMatcher] = useState(false);
  const [selected, setSelected] = useState<RecordItem | null>(null);
  const [apply, setApply] = useState(false);
  const [success, setSuccess] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");

  useEffect(() => {
    api("/public/jobs")
      .then(setJobs)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const toggleCandidateSkill = (skill: string) => {
    setCandidateSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
  };

  const filtered = jobs.filter((j) => {
    const skillsData = getJobSkillsData(j);
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      j.data.name.toLowerCase().includes(q) ||
      j.data.department.toLowerCase().includes(q) ||
      skillsData.all.some((s) => s.toLowerCase().includes(q));
    const matchDept = department === "all" || j.data.department === department;
    const matchSkill =
      selectedSkill === "Tất cả" ||
      skillsData.all.some(
        (s) =>
          s.toLowerCase() === selectedSkill.toLowerCase() ||
          s.toLowerCase().includes(selectedSkill.toLowerCase()),
      );

    if (!matchSearch || !matchDept || !matchSkill) return false;

    if (onlyMatched && candidateSkills.length > 0) {
      const m = calcSkillMatch(skillsData.core, candidateSkills);
      if (!m || m.rate < 40) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (candidateSkills.length === 0) return 0;
    const rateA = calcSkillMatch(getJobSkillsData(a).core, candidateSkills)?.rate || 0;
    const rateB = calcSkillMatch(getJobSkillsData(b).core, candidateSkills)?.rate || 0;
    return rateB - rateA;
  });

  return (
    <div className="careers">
      <header className="careers-header">
        <Link to="/careers">
          <Brand />
        </Link>
        <nav>
          <a href="#opportunities">Cơ hội nghề nghiệp</a>
          <button className="btn" onClick={() => setShowMatcher(!showMatcher)}>
            <SlidersHorizontal size={15} />
            Đối chiếu kỹ năng{" "}
            {candidateSkills.length > 0 && `(${candidateSkills.length})`}
          </button>
          <Link to="/login" className="btn">
            Đăng nhập nội bộ <ExternalLink size={15} />
          </Link>
        </nav>
      </header>

      <section className="careers-intro">
        <span className="eyebrow">TUYỂN DỤNG THEO NĂNG LỰC & KỸ NĂNG (SKILLS-FIRST)</span>
        <h1>
          Tìm việc chuẩn kỹ năng.
          <br />
          <span>Bứt phá sự nghiệp tại VCS.</span>
        </h1>
        <p>
          Hệ thống tuyển dụng ưu tiên kỹ năng thực tế. Chọn các kỹ năng sở trường của bạn
          để đối chiếu độ tương thích và tìm cơ hội phù hợp nhất.
        </p>

        <div className="careers-highlights">
          <span>
            <Zap size={15} /> Đánh giá theo năng lực thực tế
          </span>
          <span>
            <Sparkles size={15} /> Đối chiếu kỹ năng tức thì
          </span>
          <span>
            <Award size={15} /> Phản hồi ứng tuyển trong 48h
          </span>
        </div>

        <div className="careers-meta">
          <span>
            <MapPin size={17} />
            Hà Nội
          </span>
          <span>
            <BriefcaseBusiness size={17} />
            {jobs.length} vị trí đang mở
          </span>
        </div>
      </section>

      <main className="careers-main" id="opportunities">
        <div className="careers-search-panel">
          <div className="careers-search">
            <div className="search-input">
              <Search size={19} />
              <>
                <input
                  aria-label="Tìm vị trí tuyển dụng"
                  placeholder="Tìm theo vị trí hoặc kỹ năng (React, Node.js, SQL, MISA, Figma...)"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </>
              {search && (
                <button
                  className="icon-btn"
                  onClick={() => setSearch("")}
                  aria-label="Xóa tìm kiếm"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <>
              <DepartmentSelect
                value={department}
                onChange={setDepartment}
                departments={departments}
                jobs={jobs}
              />
            </>
          </div>

          <div className="skill-filter-bar">
            <span className="skill-filter-title">
              <Tag size={14} /> Lọc theo kỹ năng:
            </span>
            <div className="skill-filter-chips">
              {POPULAR_SKILL_TAGS.map((skill) => (
                <button
                  key={skill}
                  className={`skill-chip ${selectedSkill === skill ? "active" : ""}`}
                  onClick={() => setSelectedSkill(skill)}
                >
                  {skill}
                </button>
              ))}
            </div>
          </div>

          <div className={`skill-matcher-card ${showMatcher ? "expanded" : ""}`}>
            <div className="matcher-header">
              <div>
                <b className="matcher-title">
                  <Sparkles size={16} /> Công cụ đối chiếu kỹ năng của bạn (Skill Matcher)
                </b>
                <p>
                  Chọn các kỹ năng bạn có để hệ thống tự động tính tỷ lệ phù hợp trên từng
                  vị trí tuyển dụng:
                </p>
              </div>
              <div className="matcher-header-actions">
                {candidateSkills.length > 0 && (
                  <button
                    className="btn-small text-danger"
                    onClick={() => setCandidateSkills([])}
                  >
                    Xóa chọn ({candidateSkills.length})
                  </button>
                )}
                <button
                  className="btn-small"
                  onClick={() => setShowMatcher(!showMatcher)}
                >
                  {showMatcher ? "Thu gọn" : "Mở rộng"}
                </button>
              </div>
            </div>

            <div className="matcher-tags-cloud">
              {MATCHER_SUGGESTIONS.map((skill) => {
                const active = candidateSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    className={`matcher-tag ${active ? "active" : ""}`}
                    onClick={() => toggleCandidateSkill(skill)}
                  >
                    {active ? <Check size={13} /> : <Plus size={13} />} {skill}
                  </button>
                );
              })}
            </div>

            {candidateSkills.length > 0 && (
              <div className="matcher-footer">
                <span className="matcher-status">
                  Đã chọn <b>{candidateSkills.length}</b> kỹ năng:{" "}
                  {candidateSkills.join(", ")}
                </span>
                <label className="checkbox-label matcher-filter-toggle">
                  <>
                    <input
                      type="checkbox"
                      checked={onlyMatched}
                      onChange={(e) => setOnlyMatched(e.target.checked)}
                    />
                  </>
                  <span>Chỉ hiển thị vị trí phù hợp (≥ 40%)</span>
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="careers-list-head">
          <div>
            <h2>Cơ hội dành cho bạn</h2>
            {candidateSkills.length > 0 && (
              <small className="sorted-notice">
                Đã sắp xếp theo độ tương thích kỹ năng của bạn
              </small>
            )}
          </div>
          <span>{sorted.length} vị trí tuyển dụng</span>
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="error-box">{error}</div>
        ) : sorted.length ? (
          <div className="jobs-grid">
            {sorted.map((j) => {
              const skillsData = getJobSkillsData(j);
              const match = calcSkillMatch(skillsData.core, candidateSkills);
              return (
                <article className="job-card" key={j.id}>
                  <div className="job-card-top">
                    <div className="job-icon">
                      <BriefcaseBusiness size={22} />
                    </div>
                    {match !== null ? (
                      <div
                        className={`job-match-badge ${match.rate >= 70 ? "high" : match.rate >= 40 ? "medium" : "low"}`}
                      >
                        <Sparkles size={12} />
                        <span>
                          Phù hợp <b>{match.rate}%</b> ({match.matchedCount}/{match.total}{" "}
                          kỹ năng)
                        </span>
                      </div>
                    ) : (
                      <span className="job-badge-tag">Tuyển dụng trực tiếp</span>
                    )}
                  </div>

                  <span className="job-department">{j.data.department}</span>
                  <h3>{j.data.name}</h3>

                  <div className="job-tags">
                    <span>
                      <MapPin size={12} /> Hà Nội
                    </span>
                    <span>
                      <Clock size={12} /> Toàn thời gian
                    </span>
                    <span>
                      <Award size={12} /> Từ 2 năm KN
                    </span>
                  </div>

                  <div className="job-skills-section">
                    <span className="job-skills-heading">Kỹ năng cốt lõi:</span>
                    <div className="job-skills-chips">
                      {skillsData.core.slice(0, 4).map((skill) => {
                        const isMatched = candidateSkills.some(
                          (cs) =>
                            skill.toLowerCase() === cs.toLowerCase() ||
                            skill.toLowerCase().includes(cs.toLowerCase()) ||
                            cs.toLowerCase().includes(skill.toLowerCase()),
                        );
                        return (
                          <span
                            key={skill}
                            className={`skill-badge ${isMatched ? "matched" : ""}`}
                          >
                            {isMatched ? <Check size={11} /> : <Tag size={10} />}
                            {skill}
                          </span>
                        );
                      })}
                      {skillsData.core.length > 4 && (
                        <span className="skill-badge-more">
                          +{skillsData.core.length - 4}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="job-salary">{j.data.salary || "Lương thỏa thuận"}</p>

                  <div className="job-card-footer">
                    <small>Hạn nộp: {date(j.data.endDate)}</small>
                    <div className="job-card-actions">
                      <button
                        className="text-link"
                        onClick={() => {
                          setSelected(j);
                          setApply(false);
                          setSuccess("");
                        }}
                      >
                        Chi tiết <ChevronRight size={15} />
                      </button>
                      <button
                        className="btn-quick-apply"
                        onClick={() => {
                          setSelected(j);
                          setApply(true);
                          setSuccess("");
                        }}
                      >
                        Ứng tuyển
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            message="Chưa có vị trí phù hợp"
            hint="Thử tìm kiếm với kỹ năng hoặc từ khóa khác, hoặc bỏ bớt bộ lọc."
          />
        )}

        <div className="careers-address">
          <Building2 size={22} />
          <div>
            <b>VCS Việt Nam</b>
            <p>{location}</p>
          </div>
        </div>
      </main>

      <footer className="careers-footer">
        <Brand />
        <span>© 2026 VCS Việt Nam. Mọi quyền được bảo lưu.</span>
      </footer>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={
          success
            ? "Hồ sơ đã được gửi"
            : apply
              ? `Ứng tuyển: ${selected?.data.name}`
              : selected?.data.name || ""
        }
        description={selected?.data.department}
        wide
      >
        <div className="modal-body">
          {success ? (
            <div className="application-success">
              <CheckCircle2 size={52} />
              <h2>Cảm ơn bạn đã ứng tuyển!</h2>
              <p>
                Mã hồ sơ của bạn: <b>{success}</b>
              </p>
              <p>
                {confirmationEmail === "sent"
                  ? "Email xác nhận đã nhận hồ sơ đã được gửi. Vui lòng kiểm tra cả thư mục Spam."
                  : "Hồ sơ đã lưu thành công, nhưng email xác nhận chưa gửi được. Bạn không cần nộp lại CV; hãy lưu mã hồ sơ để tra cứu."}
              </p>
              <p>
                Bộ phận HR sẽ liên hệ qua email bạn đã cung cấp sau khi đánh giá bộ kỹ
                năng và hồ sơ của bạn.
              </p>
              <button className="btn primary" onClick={() => setSelected(null)}>
                Hoàn tất
              </button>
            </div>
          ) : apply && selected ? (
            <ApplicationForm
              job={selected}
              initialSkills={candidateSkills}
              onSuccess={(code, emailStatus) => {
                setSuccess(code);
                setConfirmationEmail(emailStatus);
              }}
            />
          ) : (
            selected && (
              <>
                <div className="job-detail-meta">
                  <span>
                    <MapPin size={16} />
                    Hà Nội
                  </span>
                  <span>{selected.data.salary || "Lương thỏa thuận"}</span>
                  <span>Hạn nộp: {date(selected.data.endDate)}</span>
                </div>

                {/* Skills breakdown */}
                {(() => {
                  const sData = getJobSkillsData(selected);
                  const match = calcSkillMatch(sData.core, candidateSkills);
                  return (
                    <div className="detail-skills-container">
                      <h3 className="skills-block-title">
                        <Sparkles size={17} /> Yêu cầu kỹ năng & Công nghệ
                      </h3>

                      {match !== null && (
                        <div
                          className={`detail-match-banner ${match.rate >= 70 ? "high" : match.rate >= 40 ? "medium" : "low"}`}
                        >
                          <div className="match-banner-score">
                            <b>{match.rate}%</b>
                            <span>Độ phù hợp kỹ năng</span>
                          </div>
                          <div className="match-banner-details">
                            <p>
                              Bạn đã đáp ứng{" "}
                              <b>
                                {match.matchedCount}/{match.total}
                              </b>{" "}
                              kỹ năng cốt lõi của vị trí này.
                            </p>
                            {match.matchedSkills.length > 0 && (
                              <small>
                                Kỹ năng khớp: {match.matchedSkills.join(", ")}
                              </small>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="skills-detail-grid">
                        <div className="skill-detail-card">
                          <b>
                            <Tag size={14} /> Kỹ năng chuyên môn chính:
                          </b>
                          <div className="skill-tags-flow">
                            {sData.core.map((s) => (
                              <span
                                key={s}
                                className={`skill-badge large ${candidateSkills.includes(s) ? "matched" : ""}`}
                              >
                                {candidateSkills.includes(s) && <Check size={12} />}
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="skill-detail-card">
                          <b>
                            <Code2 size={14} /> Công cụ & Công nghệ sử dụng:
                          </b>
                          <div className="skill-tags-flow">
                            {sData.tools.map((s) => (
                              <span key={s} className="skill-badge large neutral">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="skill-detail-card">
                          <b>
                            <Award size={14} /> Kỹ năng mềm & Tác phong:
                          </b>
                          <div className="skill-tags-flow">
                            {sData.soft.map((s) => (
                              <span key={s} className="skill-badge large neutral">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {[
                  ["description", "Mô tả công việc"],
                  ["requirements", "Yêu cầu công việc"],
                  ["benefits", "Quyền lợi"],
                  ["workingHours", "Thời gian làm việc"],
                ].map(([key, title]) => (
                  <section className="job-detail-section" key={key}>
                    <h3>{title}</h3>
                    <p>{selected.data[key] || "Theo thỏa thuận"}</p>
                  </section>
                ))}

                <div className="location-note">
                  <MapPin size={17} />
                  {location}
                </div>
              </>
            )
          )}
        </div>

        {selected && !success && !apply && (
          <div className="modal-footer">
            <button className="btn" onClick={() => setSelected(null)}>
              Đóng
            </button>
            <button className="btn primary" onClick={() => setApply(true)}>
              <Send size={15} />
              Ứng tuyển vị trí này
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
