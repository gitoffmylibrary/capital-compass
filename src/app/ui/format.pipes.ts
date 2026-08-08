import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'money', standalone: true })
export class MoneyPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 0): string {
    if (value === null || value === undefined || !isFinite(value)) return '—';
    const sign = value < 0 ? '-' : '';
    return (
      sign +
      '$' +
      Math.abs(value).toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    );
  }
}

/** Rounds to a readable magnitude — $52,400 rather than $52,437.19. */
@Pipe({ name: 'moneyRound', standalone: true })
export class MoneyRoundPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined || !isFinite(value)) return '—';
    const abs = Math.abs(value);
    const step = abs >= 10_000 ? 100 : abs >= 1_000 ? 10 : 1;
    const rounded = Math.round(value / step) * step;
    return (rounded < 0 ? '-$' : '$') + Math.abs(rounded).toLocaleString('en-US');
  }
}

@Pipe({ name: 'pct', standalone: true })
export class PctPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 1): string {
    if (value === null || value === undefined || !isFinite(value)) return '—';
    return value.toFixed(decimals) + '%';
  }
}

@Pipe({ name: 'ratio', standalone: true })
export class RatioPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) return '—';
    if (!isFinite(value)) return '∞';
    return value.toFixed(2) + '×';
  }
}

/** Business days into something a person can plan around. */
@Pipe({ name: 'speed', standalone: true })
export class SpeedPipe implements PipeTransform {
  transform(days: number | null | undefined): string {
    if (days === null || days === undefined || !isFinite(days)) return '—';
    if (days <= 0) return 'immediate';
    if (days <= 14) return `${Math.round(days)} days`;
    if (days < 60) return `${Math.round(days / 7)} weeks`;
    return `${Math.round(days / 30)} months`;
  }
}

@Pipe({ name: 'months', standalone: true })
export class MonthsPipe implements PipeTransform {
  transform(months: number | null | undefined): string {
    if (!months || !isFinite(months)) return '—';
    if (months % 12 === 0) return `${months / 12} yr`;
    if (months < 24) return `${months} mo`;
    return `${(months / 12).toFixed(1)} yr`;
  }
}
