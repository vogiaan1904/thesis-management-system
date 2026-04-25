type GradingRole = 'supervisor' | 'reviewer' | 'council';

interface GradingRoleTabProps {
  value: GradingRole;
  onChange: (role: GradingRole) => void;
  counts: { supervisor: number; reviewer: number; council: number };
}

const TABS: { key: GradingRole; label: string }[] = [
  { key: 'supervisor', label: 'As Supervisor' },
  { key: 'reviewer', label: 'As Reviewer' },
  { key: 'council', label: 'As Committee Member' },
];

export default function GradingRoleTab({ value, onChange, counts }: GradingRoleTabProps) {
  return (
    <div className="flex border-b border-gray-200">
      {TABS.map((tab) => {
        const isActive = value === tab.key;
        const count = counts[tab.key];
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-2 ${
              isActive
                ? 'border-[#7C2946] text-[#7C2946]'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
            {count > 0 && (
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                  isActive
                    ? 'bg-[#7C2946]/10 text-[#7C2946]'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
