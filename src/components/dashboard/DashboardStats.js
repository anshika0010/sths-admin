import StatCard from "./StatCard";

export default function DashboardStats({
  stats,
  isLoading = false,
}) {

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {stats.map((stat) => (
        <StatCard
          key={stat.id}
          {...stat}
          labelOnTop
          isLoading={isLoading}
        />
      ))}
    </div>
  );
}