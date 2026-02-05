"use client";

export default function PeopleFeatureCard({
  title, desc, img, fallbackSrc, Icon,
}: {
  title: string;
  desc: string;
  img: string;
  fallbackSrc?: string;
  Icon?: React.ElementType<React.SVGProps<SVGSVGElement>>;
}) {
  return (
    <div className="ia-card-img ia-glass ia-ring rounded-2xl">
      <div className="absolute top-3 left-3 z-[1] ia-chip">
        {Icon ? <Icon className="ia-icon" /> : null}
      </div>
      <img
        src={img}
        alt={title}
        className="w-full h-56 md:h-64 object-cover block"
        onError={(e) => {
          const el = e.currentTarget as HTMLImageElement;
          if (fallbackSrc && el.src !== fallbackSrc) el.src = fallbackSrc;
        }}
      />
      <div className="absolute inset-x-0 bottom-0 p-5 z-[1]">
        <h3 className="text-base font-semibold text-neutral-50">{title}</h3>
        <p className="text-sm text-neutral-300 mt-1">{desc}</p>
      </div>
    </div>
  );
}
