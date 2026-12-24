import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Tailwind sınıflarını güvenli ve çakışmasız biçimde birleştirir */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
