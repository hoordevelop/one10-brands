import Image from "next/image";
import { mediaPath } from "@/lib/media";

export function PortfolioImage({ id, alt, src: remote }: { id?: string | null; alt: string; src?: string | null }) {
  if (remote) {
    return <img src={remote} alt={alt} className="aspect-[16/10] h-auto w-full object-cover" />;
  }
  const src = mediaPath(id);
  if (!src) return null;
  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={750}
      unoptimized
      className="aspect-[16/10] h-auto w-full object-cover"
    />
  );
}
