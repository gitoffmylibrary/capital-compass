import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SessionService } from '../../core/session.service';

@Component({
  selector: 'app-welcome',
  standalone: true,
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
})
export class WelcomeComponent {
  private readonly router = inject(Router);
  readonly session = inject(SessionService);

  start() {
    this.session.reset();
    this.router.navigate(['/intake']);
  }

  loadDemo() {
    this.session.loadDemoScenario();
    this.router.navigate(['/intake'], { queryParams: { step: 'review' } });
  }
}
