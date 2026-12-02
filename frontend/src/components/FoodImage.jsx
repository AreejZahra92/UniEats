import { useState } from 'react';

const THEMES = {
  Breakfast: ['🍳', '#fbe7b8', '#f2c46d'],
  'Fast Food': ['🍔', '#f9d3c2', '#e8896a'],
  Lunch: ['🍛', '#f6dfc2', '#e1a15f'],
  Snacks: ['🥟', '#f4e1c1', '#d9a566'],
  Drinks: ['🥤', '#f7d6d0', '#df8f84'],
  Other: ['🍽️', '#efe3d2', '#d6bf9d'],
};
export const emojiFor = (cat) => (THEMES[cat] || THEMES.Other)[0];

/** Real photo when available; a warm, category-themed placeholder if there is none or it fails to load. */
export default function FoodImage({ src, alt, category }) {
  const [broken, setBroken] = useState(false);
  const [emoji, a, b] = THEMES[category] || THEMES.Other;
  if (!src || broken) {
    return (
      <div className="ph" style={{ '--ph-a': a, '--ph-b': b }} role="img" aria-label={alt || 'Food'}>
        <span aria-hidden="true">{emoji}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} />;
}
