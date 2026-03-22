# The Forge Logo -- Design Spec

**Date**: 2026-03-20
**Status**: Approved
**Approach**: Hand-crafted inline SVG (Approach A)

## Concept

A clean, geometric anvil silhouette struck by a single white lightning bolt from above. Gold anvil on dark navy background. The bolt is white with an electric glow. Premium, minimal, unmistakable at 32px.

## Visual Breakdown

### Anvil
- Classic blacksmith anvil profile: horn pointing left, flat top face, stepped base
- Filled solid gold (#D4AF37)
- Minimal detail -- just the silhouette shape. No textures, no extra lines.

### Lightning Bolt
- Single sharp zigzag bolt coming from directly above
- Strikes the center of the anvil's top face
- Filled white (#FFFFFF)
- CSS `drop-shadow(0 0 6px rgba(255,255,255,0.7))` glow for electric effect

### Impact Sparks
- Two tiny spark lines radiating from the strike point at 45-degree angles
- Same white fill with glow
- Keeps it dynamic without being busy

## Technical Spec

| Property | Value |
|----------|-------|
| Format | Inline SVG |
| ViewBox | 0 0 64 64 |
| Nav size | 32x32px |
| Location | index.html `.nav-brand svg` |

## Color Summary

| Element | Fill | Effect |
|---------|------|--------|
| Anvil body | #D4AF37 (gold) | `drop-shadow(0 0 8px rgba(212,175,55,0.3))` |
| Lightning bolt | #FFFFFF (white) | `drop-shadow(0 0 6px rgba(255,255,255,0.7))` |
| Impact sparks | #FFFFFF (white) | Same glow as bolt |

## Style

- Clean and premium, matching the glassmorphism dashboard theme
- "Boutique expertise + tech-forward" brand positioning
- No animation by default (hover glow pulse is a future UX polish item)
- Gold fill uses `currentColor` inherited from parent; bolt is hardcoded white

## Implementation

Replace the current inline SVG in `index.html` inside `.nav-brand` with the new anvil + bolt paths. Update the CSS filter on `.nav-brand svg` to include the gold drop-shadow.
