const API_BASE = process.env.NEXT_PUBLIC_API_URL || "https://antyl-backend.onrender.com";

export interface MetricBlock {
  today: number;
  total: number;
  trend_7d: { date: string; count: number }[];
}

export interface RecruiterFunnel {
  total_applications: number;
  shortlisted: number;
  interviews: number;
  hired: number;
  shortlist_rate: number;
  interview_rate: number;
  hire_rate: number;
}

export interface MonthlyPoint {
  month: string;
  count: number;
}

export interface CompanyCount {
  company: string;
  count: number;
}

export interface TopRole {
  role: string;
  count: number;
}

export interface CandidateMetrics {
  applications_today: number;
  applications_total: number;
  shortlist_rate: number;
  interview_rate: number;
  interviews_scheduled: number;
  next_interview_date: string | null;
  offers_received: number;
  avg_skill_match_score: number;
  top_matched_roles: TopRole[];
  weekly_trend: { this_week: number; last_week: number };
}

export interface DashboardMetrics {
  developers: MetricBlock;
  recruiters: MetricBlock;
  jobs: MetricBlock;
  matches: MetricBlock;
  recruiter_funnel: RecruiterFunnel;
  recruiter_monthly_users: MonthlyPoint[];
  jobs_monthly: MonthlyPoint[];
  live_jobs: number;
  jobs_per_company: CompanyCount[];
  candidate_metrics: CandidateMetrics;
}

export interface AdminJob {
  id: string;
  title: string | null;
  company: string;
  status: string | null;
  created_at: string | null;
  applicant_count: number;
}

export async function adminLogin(username: string, password: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  return res.ok;
}

export async function adminLogout(): Promise<void> {
  await fetch(`${API_BASE}/admin/logout`, {
    method: "POST",
    credentials: "include",
  });
}

export async function fetchAdminMetrics(): Promise<DashboardMetrics | null> {
  const res = await fetch(`${API_BASE}/admin/metrics`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchAdminJobs(): Promise<AdminJob[] | null> {
  const res = await fetch(`${API_BASE}/admin/jobs`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) return null;
  return res.json();
}

// Downloads the developer leaderboard as a CSV. The file is generated
// server-side (so github_token and other private columns never reach
// the browser) and saved via a temporary blob URL.
export async function downloadLeaderboardCsv(): Promise<boolean> {
  const res = await fetch(`${API_BASE}/admin/leaderboard/export`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) return false;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `antyl-leaderboard-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}

// Downloads the next batch of 25 candidates with no GitHub connected.
// Each click logs that batch server-side, so the same people are not
// returned again for 4 days.
export async function downloadNoGithubCandidatesCsv(): Promise<boolean> {
  const res = await fetch(`${API_BASE}/admin/candidates/no-github/export`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) return false;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `antyl-no-github-candidates-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}