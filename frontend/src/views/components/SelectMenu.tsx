import { Select } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

import { CONTROL_CLASS, LABEL_CLASS } from './Form'

export interface SelectOption {
  value: string
  label: string
}

interface SelectMenuProps {
  label: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  className?: string
}

// Pengganti <select> bawaan: daftar pilihannya mengikuti gaya aplikasi, tetapi
// papan ketik dan pembaca layar tetap ditangani Base UI.
export function SelectMenu({
  label,
  options,
  value,
  onChange,
  placeholder,
  hint,
  required,
  disabled,
  hideLabel,
  className = 'h-9 w-full px-3',
}: SelectMenuProps) {
  return (
    <Select.Root
      items={options}
      value={value || null}
      onValueChange={(next) => onChange(next ?? '')}
      required={required}
      disabled={disabled}
    >
      <div className={hideLabel ? '' : 'flex flex-col gap-1.5'}>
        <Select.Label className={hideLabel ? 'sr-only' : LABEL_CLASS}>{label}</Select.Label>
        <Select.Trigger
          className={`${CONTROL_CLASS} ${className} flex items-center justify-between gap-2 text-left data-[popup-open]:border-navy-500`}
        >
          <Select.Value className="truncate data-[placeholder]:text-slate-500" placeholder={placeholder} />
          <Select.Icon className="shrink-0 text-slate-400">
            <ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </Select.Icon>
        </Select.Trigger>
        {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
      </div>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false} align="start" sideOffset={6} className="z-50 outline-none">
          <Select.Popup className="max-h-[var(--available-height)] min-w-[var(--anchor-width)] overflow-y-auto rounded-xl bg-white p-1 shadow-panel transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="flex cursor-default items-center justify-between gap-6 rounded-lg px-2.5 py-2 text-[13px] text-slate-700 outline-none select-none data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900 data-[selected]:font-medium data-[selected]:text-slate-900 pointer-coarse:py-3"
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden="true" className="size-4 text-navy-600" strokeWidth={2} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
