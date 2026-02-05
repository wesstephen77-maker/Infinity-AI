export default function MiniFeatureCard({ title, desc, Icon }:{
  title:string; desc:string; Icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
}) {
  return (
    <div className="ia-glass ia-ring p-5 rounded-2xl">
      <div className="ia-chip mb-3">{Icon ? <Icon className="ia-icon" /> : null}</div>
      <h4 className="font-semibold mb-1">{title}</h4>
      <p className="text-sm text-neutral-400">{desc}</p>
    </div>
  );
}
