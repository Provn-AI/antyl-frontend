import { AdminJob } from "@/lib/adminDashboard";

export default function JobsTable({ jobs }: { jobs: AdminJob[] }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="px-5 py-3 font-medium">Job</th>
            <th className="px-5 py-3 font-medium">Company</th>
            <th className="px-5 py-3 font-medium">Status</th>
            <th className="px-5 py-3 font-medium">Posted</th>
            <th className="px-5 py-3 font-medium text-right">Candidates</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id} className="border-b border-gray-100 last:border-0">
              <td className="px-5 py-3 text-gray-900">{j.title ?? "Untitled"}</td>
              <td className="px-5 py-3 text-gray-600">{j.company}</td>
              <td className="px-5 py-3 text-gray-600">{j.status ?? "-"}</td>
              <td className="px-5 py-3 text-gray-600">{(j.created_at ?? "").slice(0, 10)}</td>
              <td className="px-5 py-3 text-right font-semibold text-gray-900">{j.applicant_count}</td>
            </tr>
          ))}
          {jobs.length === 0 && (
            <tr>
              <td colSpan={5} className="px-5 py-6 text-center text-gray-400">
                No jobs yet
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}