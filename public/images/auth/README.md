# PayTrail Auth Mascot Assets

This directory holds original, brand-safe mascot cutouts for the PayTrail authentication and onboarding pages.

## Asset Specification

| Filename | Pose | Used On | Priority | Max Budget |
| --- | --- | --- | --- | --- |
| `login.webp` | Pointing and winking | `/login` | `true` | ~250 KB |
| `signup.webp` | Celebrating | `/signup` | `false` | ~250 KB |
| `forgot-password.webp` | Thinking | `/forgot-password`, `/update-password` | `false` | ~250 KB |
| `neutral.webp` | Neutral welcoming pose | `/auth/confirm-email`, `/admin/verify-mfa`, `/onboarding` | `false` | ~250 KB |

## Requirements
- **Format:** Transparent WebP or AVIF (2x resolution, e.g. `640x840` rendered at `320x420` via `next/image` with explicit `width` and `height` to prevent CLS).
- **Alpha & Edges:** Must have a true transparent background (`hasAlpha: true`) with **no** rectangular backdrop, **no** white/black halo, **no** feathered box edges, and **no** third-party logos.
- **Accessibility:** Rendered strictly as decorative (`alt=""` and `aria-hidden="true"`).
- **Fallback:** While these transparent WebP assets are not yet present in `/public/images/auth/`, `AuthMascot` automatically hides the mascot and lets `AuthProductPreview` carry the left brand panel cleanly.

## Audit Notes
- Legacy `/public/images/paytrail-creator.webp` (third-party fox logo) was removed.
- `login.webp` (`682x1024`, ~68.7 KB, transparent WebP `hasAlpha: true`) was extracted from the user-provided fox-free creator mascot (`media_1795998892149_00312ef2.jpg`) with clean edge-flood transparency and anti-aliased boundary smoothing.
- `signup.webp`, `forgot-password.webp`, and `neutral.webp` remain hidden (`mascotAvailable={false}`) until those poses are provided.
