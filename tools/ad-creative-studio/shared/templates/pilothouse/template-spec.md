# Template Specification: Pilothouse Case Studies

## Source
- **URL:** https://www.pilothouse.co/case-studies
- **Scrape Date:** 2026-03-06
- **Platform:** Webflow

---

## Design Tokens

### Typography
| Element | Font Family | Size | Weight | Line Height | Letter Spacing |
|---------|------------|------|--------|-------------|----------------|
| Hero Headline | System/Webflow (→ **Inter**) | 48px | 700 (Bold) | 1.15 | -0.02em |
| Section Title | System/Webflow (→ **Inter**) | 36px | 700 (Bold) | 1.2 | -0.01em |
| Card Title | System/Webflow (→ **Inter**) | 24px | 600 (SemiBold) | 1.3 | 0 |
| Card Description | System/Webflow (→ **Inter**) | 14-16px | 400 (Regular) | 1.5 | 0 |
| Metric Value | System/Webflow (→ **Inter**) | 28-32px | 700 (Bold) | 1.1 | 0 |
| Metric Label | System/Webflow (→ **Inter**) | 12-14px | 400 (Regular) | 1.4 | 0 |
| CTA Text | System/Webflow (→ **Inter**) | 14px | 600 (SemiBold) | 1 | 0.02em |
| Filter Tags | System/Webflow (→ **Inter**) | 14px | 500 (Medium) | 1 | 0 |

**Font Mapping:** Source uses system/Webflow default sans-serif → mapped to **Inter** (Google Fonts)

### Colors
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#FFFFFF` | Page background, card backgrounds |
| `--bg-secondary` | `#F5F5F5` | Alternating section backgrounds |
| `--bg-dark` | `#000000` | Dark section backgrounds (CTA section) |
| `--text-primary` | `#000000` | Headlines, card titles |
| `--text-secondary` | `#333333` | Body copy, descriptions |
| `--text-tertiary` | `#666666` | Metric labels, secondary info |
| `--text-inverse` | `#FFFFFF` | Text on dark backgrounds |
| `--accent-green` | `#00C853` | Growth arrows, positive indicators |
| `--accent-black` | `#000000` | Up arrows (black variant) |
| `--border-light` | `#E0E0E0` | Card borders, dividers |
| `--cta-bg` | `#000000` | CTA button background |
| `--cta-text` | `#FFFFFF` | CTA button text |
| `--filter-active` | `#000000` | Active filter tag |
| `--filter-inactive` | `#E8E8E8` | Inactive filter tag background |

### Spacing
| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` | Metric icon gap |
| `--space-sm` | `8px` | Metric label spacing |
| `--space-md` | `16px` | Card internal padding |
| `--space-lg` | `24px` | Section padding, card gaps |
| `--space-xl` | `40px` | Section vertical spacing |
| `--space-2xl` | `64px` | Hero section padding |
| `--card-padding` | `24px` | Card content area padding |
| `--card-gap` | `24px` | Gap between grid cards |
| `--metrics-gap` | `16px` | Gap between metric blocks |

### Border & Radius
| Token | Value | Usage |
|-------|-------|-------|
| `--radius-card` | `12px` | Card container corners |
| `--radius-image` | `12px 12px 0 0` | Card image top corners |
| `--radius-button` | `8px` | CTA buttons |
| `--radius-tag` | `20px` | Filter tags (pill shape) |
| `--border-card` | `1px solid #E0E0E0` | Card border |

### Shadows
| Token | Value | Usage |
|-------|-------|-------|
| `--shadow-card` | `0 2px 8px rgba(0,0,0,0.06)` | Card resting state |
| `--shadow-card-hover` | `0 4px 16px rgba(0,0,0,0.1)` | Card hover state |

---

## Component Patterns

### Case Study Card Structure
```
┌──────────────────────────────────┐
│  [Featured Image - 16:9 ratio]   │
│  Full width, rounded top corners │
├──────────────────────────────────┤
│  [Client Logo] 60-80px width     │
│  Grayscale treatment             │
│                                  │
│  [Card Title]                    │
│  Bold, 24px, black               │
│                                  │
│  [Description - 2-3 lines]       │
│  Truncated with line-clamp       │
│                                  │
│  ┌─────────┬─────────┬─────────┐ │
│  │ +115%   │ +99%    │ +83%    │ │
│  │ ↑       │ ↑       │ ↑       │ │
│  │ Gross   │ Active  │ Shipped │ │
│  │ Profit  │ Subs    │ Revenue │ │
│  └─────────┴─────────┴─────────┘ │
│                                  │
│  [Read Case Study →]             │
│  CTA link / button               │
└──────────────────────────────────┘
```

### KPI Metric Block
```
┌──────────────┐
│  +115%  ↑    │  ← Large bold value + up arrow icon
│  Monthly     │  ← Metric label line 1
│  Gross Profit│  ← Metric label line 2
└──────────────┘
```
- Value: 28-32px, bold, black
- Arrow: Black SVG arrow-up icon, ~16px
- Label: 12-14px, regular, gray (#666)
- Metrics displayed in 3-column row

### Filter Bar
```
[ Meta ] [ Google ] [ CRO ] [ Amazon ] [ YouTube ] [ TikTok ] [ Email & Retention ]
```
- Pill-shaped tags with `border-radius: 20px`
- Active: black bg, white text
- Inactive: light gray bg, dark text

### Hero Section
- Large headline: "Experience proven growth strategies that brands like yours trust"
- Product collage background image
- Clean white overlay or full-width imagery

### Testimonial Section
- Client photo/video + quote text
- Company logo + name/title attribution
- Carousel format with navigation dots

---

## HTML Skeleton - Case Study Card

```html
<div class="case-card">
  <div class="card-image">
    <img src="{{hero_image}}" alt="{{client_name}}" />
  </div>
  <div class="card-content">
    <img class="client-logo" src="{{logo}}" alt="{{client_name}} logo" />
    <h3 class="card-title">{{headline}}</h3>
    <p class="card-description">{{description}}</p>
    <div class="metrics-row">
      <div class="metric">
        <div class="metric-value">
          <span>{{metric_1_value}}</span>
          <svg class="arrow-up"><!-- up arrow --></svg>
        </div>
        <div class="metric-label">{{metric_1_label}}</div>
      </div>
      <div class="metric">
        <div class="metric-value">
          <span>{{metric_2_value}}</span>
          <svg class="arrow-up"><!-- up arrow --></svg>
        </div>
        <div class="metric-label">{{metric_2_label}}</div>
      </div>
      <div class="metric">
        <div class="metric-value">
          <span>{{metric_3_value}}</span>
          <svg class="arrow-up"><!-- up arrow --></svg>
        </div>
        <div class="metric-label">{{metric_3_label}}</div>
      </div>
    </div>
    <a class="cta-button" href="#">Read Case Study →</a>
  </div>
</div>
```

---

## Extracted CSS (Reconstructed)

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {
  --bg-primary: #FFFFFF;
  --bg-secondary: #F5F5F5;
  --bg-dark: #000000;
  --text-primary: #000000;
  --text-secondary: #333333;
  --text-tertiary: #666666;
  --text-inverse: #FFFFFF;
  --accent-green: #00C853;
  --border-light: #E0E0E0;
  --radius-card: 12px;
  --radius-button: 8px;
  --shadow-card: 0 2px 8px rgba(0,0,0,0.06);
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  color: var(--text-primary);
  background: var(--bg-primary);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.case-card {
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-card);
  overflow: hidden;
  box-shadow: var(--shadow-card);
  transition: box-shadow 0.2s ease;
}

.case-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.1);
}

.card-image img {
  width: 100%;
  aspect-ratio: 16/9;
  object-fit: cover;
  display: block;
}

.card-content {
  padding: 24px;
}

.client-logo {
  width: 80px;
  height: auto;
  filter: grayscale(100%);
  margin-bottom: 16px;
}

.card-title {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.card-description {
  font-size: 15px;
  line-height: 1.5;
  color: var(--text-secondary);
  margin-bottom: 20px;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.metrics-row {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
}

.metric {
  flex: 1;
}

.metric-value {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.1;
  margin-bottom: 4px;
}

.arrow-up {
  width: 16px;
  height: 16px;
  color: var(--accent-green);
}

.metric-label {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-tertiary);
  line-height: 1.4;
}

.cta-button {
  display: inline-block;
  padding: 12px 24px;
  background: var(--bg-dark);
  color: var(--text-inverse);
  border-radius: var(--radius-button);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  letter-spacing: 0.02em;
  transition: opacity 0.2s ease;
}

.cta-button:hover {
  opacity: 0.85;
}
```

---

## Ad Template Adaptation Notes
- Card pattern translates well to single-ad format (1080x1080 and 1080x1920)
- Metrics row is the strongest visual element — should be prominent in ads
- Keep black/white/green palette for clean, data-driven aesthetic
- Logo placement top or bottom, hero image as background or contained
- Headline + 3 metrics + CTA = core ad structure
