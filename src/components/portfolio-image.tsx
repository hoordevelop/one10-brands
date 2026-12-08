import Image from "next/image";
import { mediaPath } from "@/lib/media";

export function PortfolioImage({ id, alt }: { id?: string | null; alt: string }) {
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
