import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ClinicBrandingDto } from '../../models/clinic.models';

export const DEFAULT_BRAND_NAME = 'AppClin';
export const DEFAULT_BRAND_SUBTITLE = 'Gestão Clínica';
export const DEFAULT_PRIMARY_COLOR = '#17665b';
export const DEFAULT_PRIMARY_DARK_COLOR = '#105247';
export const DEFAULT_BG_HOVER = '#eaf3ee';
export const DEFAULT_TEAL_SURFACE = '#eaf6f1';
export const MIN_WCAG_AA_CONTRAST = 4.5;
export const LAST_SLUG_KEY = 'appclin_last_slug';

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

@Injectable({
  providedIn: 'root'
})
export class TenantThemeService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  readonly branding = signal<ClinicBrandingDto | null>(null);

  readonly brandName = computed(() => {
    const b = this.branding();
    return b?.brandName?.trim() || DEFAULT_BRAND_NAME;
  });

  readonly brandSubtitle = computed(() => {
    const b = this.branding();
    return b?.brandSubtitle?.trim() || DEFAULT_BRAND_SUBTITLE;
  });

  readonly primaryColor = computed(() => {
    const b = this.branding();
    return b?.primaryColor && HEX_REGEX.test(b.primaryColor) ? b.primaryColor : DEFAULT_PRIMARY_COLOR;
  });

  readonly primaryDarkColor = computed(() => {
    const b = this.branding();
    return b?.primaryDarkColor && HEX_REGEX.test(b.primaryDarkColor)
      ? b.primaryDarkColor
      : deriveDarkColor(this.primaryColor());
  });

  readonly logoUrl = computed(() => this.branding()?.logoUrl || null);
  readonly iconUrl = computed(() => this.branding()?.iconUrl || null);
  readonly showPoweredBy = computed(() => this.branding()?.showPoweredBy ?? true);

  applyBranding(branding: ClinicBrandingDto | null): void {
    this.branding.set(branding);

    if (!branding) {
      this.applyCssVariables(
        DEFAULT_PRIMARY_COLOR,
        DEFAULT_PRIMARY_DARK_COLOR,
        DEFAULT_BG_HOVER,
        DEFAULT_TEAL_SURFACE
      );
      this.updateHeadMetadata(
        `${DEFAULT_BRAND_NAME} · Gestão de Clínicas e Consultórios`,
        DEFAULT_PRIMARY_COLOR,
        'favicon.svg'
      );
      return;
    }

    if (branding.slug) {
      try {
        localStorage.setItem(LAST_SLUG_KEY, branding.slug);
      } catch {
        // Ignora indisponibilidade de localStorage
      }
    }

    const primary = HEX_REGEX.test(branding.primaryColor) ? branding.primaryColor : DEFAULT_PRIMARY_COLOR;
    const primaryDark = HEX_REGEX.test(branding.primaryDarkColor)
      ? branding.primaryDarkColor
      : deriveDarkColor(primary);
    const softHover = primary === DEFAULT_PRIMARY_COLOR ? DEFAULT_BG_HOVER : deriveSoftSurface(primary, 0.10);
    const softTeal = primary === DEFAULT_PRIMARY_COLOR ? DEFAULT_TEAL_SURFACE : deriveSoftSurface(primary, 0.08);

    this.applyCssVariables(primary, primaryDark, softHover, softTeal);

    const displayTitle = branding.brandName?.trim() || DEFAULT_BRAND_NAME;
    const subtitle = branding.brandSubtitle?.trim() || 'Gestão de Clínicas e Consultórios';
    this.updateHeadMetadata(
      `${displayTitle} · ${subtitle}`,
      primary,
      branding.iconUrl || 'favicon.svg'
    );
  }

  loadPublicBrandingBySlug(slug: string): void {
    const clean = slug?.trim();
    if (!clean) return;
    this.http.get<ClinicBrandingDto>(`/api/public/branding/${encodeURIComponent(clean)}`).subscribe({
      next: (dto) => this.applyBranding(dto),
      error: () => {
        // Falha silenciosa mantendo tema padrão AppClin
      }
    });
  }

  resetTheme(): void {
    this.applyBranding(null);
  }

  calculateContrastRatio(hexColor: string): number {
    return calculateWhiteContrastRatio(hexColor);
  }

  isAccessiblePrimaryColor(hexColor: string): boolean {
    return isAccessiblePrimaryColor(hexColor);
  }

  private applyCssVariables(primary: string, primaryDark: string, bgHover: string, teal: string): void {
    const rootStyle = this.document?.documentElement?.style;
    if (!rootStyle) return;
    rootStyle.setProperty('--primary', primary);
    rootStyle.setProperty('--primary-dark', primaryDark);
    rootStyle.setProperty('--bg-hover', bgHover);
    rootStyle.setProperty('--teal', teal);
  }

  private updateHeadMetadata(title: string, themeColor: string, faviconHref: string): void {
    if (!this.document) return;
    this.document.title = title;

    const themeMeta = this.document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', themeColor);
    }

    const iconLink = this.document.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.setAttribute('href', faviconHref);
      iconLink.setAttribute('type', faviconHref.endsWith('.svg') ? 'image/svg+xml' : 'image/png');
    }
  }
}

export function calculateWhiteContrastRatio(hexColor: string): number {
  if (!hexColor || !HEX_REGEX.test(hexColor.trim())) {
    return 0;
  }
  const clean = hexColor.trim().slice(1);
  const r = linearize(parseInt(clean.slice(0, 2), 16) / 255);
  const g = linearize(parseInt(clean.slice(2, 4), 16) / 255);
  const b = linearize(parseInt(clean.slice(4, 6), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return Number(((1.0 + 0.05) / (lum + 0.05)).toFixed(2));
}

export function isAccessiblePrimaryColor(hexColor: string): boolean {
  return calculateWhiteContrastRatio(hexColor) >= MIN_WCAG_AA_CONTRAST;
}

export function deriveDarkColor(hexColor: string): string {
  if (!hexColor || !HEX_REGEX.test(hexColor.trim())) {
    return DEFAULT_PRIMARY_DARK_COLOR;
  }
  const clean = hexColor.trim().slice(1);
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * 0.8));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * 0.8));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * 0.8));
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function deriveSoftSurface(hexColor: string, weight: number): string {
  if (!hexColor || !HEX_REGEX.test(hexColor.trim())) {
    return DEFAULT_TEAL_SURFACE;
  }
  const clean = hexColor.trim().slice(1);
  const r = Math.round(255 * (1 - weight) + parseInt(clean.slice(0, 2), 16) * weight);
  const g = Math.round(255 * (1 - weight) + parseInt(clean.slice(2, 4), 16) * weight);
  const b = Math.round(255 * (1 - weight) + parseInt(clean.slice(4, 6), 16) * weight);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function linearize(c: number): number {
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function toHex(value: number): string {
  return value.toString(16).padStart(2, '0');
}
