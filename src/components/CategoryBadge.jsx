import { badgeClassesFor, CATEGORIES } from '../lib/categories'

export default function CategoryBadge({ cat, size = 'sm', showLabel = true }) {
  const data = CATEGORIES[cat] || CATEGORIES.E
  const sz = size === 'lg' ? 'text-sm px-3 py-1' : 'text-xs px-2 py-0.5'
  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full ${sz}`}
      style={badgeClassesFor(cat)}
      title={data.description}
    >
      {showLabel ? data.label : ''}
    </span>
  )
}
