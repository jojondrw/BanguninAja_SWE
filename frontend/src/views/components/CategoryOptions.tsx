import { SPENDING_CATEGORIES, SPENDING_CATEGORY_LABEL } from '../../models/spending'

export function CategoryOptions({ emptyLabel }: { emptyLabel: string }) {
  return (
    <>
      <option value="">{emptyLabel}</option>
      {SPENDING_CATEGORIES.map((category) => (
        <option key={category} value={category}>
          {SPENDING_CATEGORY_LABEL[category]}
        </option>
      ))}
    </>
  )
}
