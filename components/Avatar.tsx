const tones = [
  "from-teal-500 to-emerald-400",
  "from-rose-500 to-orange-400",
  "from-sky-500 to-blue-600",
  "from-violet-500 to-fuchsia-500",
  "from-amber-500 to-yellow-400",
];

export default function Avatar({ name, size = 40, src }: { name: string; size?: number; src?: string }) {
  const box = { width: size, height: size, fontSize: size / 2.4 };
  if (src) return <img src={src} alt={name} style={box} className="shrink-0 rounded-full object-cover" />;
  const tone = tones[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length];
  return (
    <div style={box} className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold text-white ${tone}`}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}
