export interface TestimonialItem {
  id: string;
  creatorName: string;
  handle: string;
  niche: string;
  quote: string;
  verifiedDate?: string;
}

/**
 * Verified creator testimonials.
 * Keep EMPTY until real, permissioned customer testimonials are collected.
 * TestimonialsSection renders null when this array is empty (zero fabricated social proof).
 */
export const VERIFIED_TESTIMONIALS: TestimonialItem[] = [];

interface TestimonialsSectionProps {
  items?: TestimonialItem[];
}

export function TestimonialsSection({
  items = VERIFIED_TESTIMONIALS,
}: TestimonialsSectionProps) {
  if (!items || items.length === 0) {
    return null;
  }

  return (
    <section
      id="testimonials"
      className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Verified Creator Feedback
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-foreground">
            What creators say about PayTrail
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {items.map((item) => (
            <blockquote
              key={item.id}
              className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between gap-4"
            >
              <p className="text-sm text-foreground leading-relaxed">
                &ldquo;{item.quote}&rdquo;
              </p>
              <footer className="border-t border-border pt-3 text-xs">
                <div className="font-bold text-foreground">{item.creatorName}</div>
                <div className="text-muted-foreground font-mono">
                  {item.handle} &bull; {item.niche}
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
