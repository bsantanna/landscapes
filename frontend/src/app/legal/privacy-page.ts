import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieConsent } from '../consent/cookie-consent';
import { Seo } from '../seo/seo';
import { ISSUES_URL } from '../site-config';

@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink],
  templateUrl: './privacy-page.html',
})
export class PrivacyPage {
  protected readonly consent = inject(CookieConsent);
  protected readonly issuesUrl = ISSUES_URL;

  constructor() {
    inject(Seo).setPageMeta({
      title: 'Privacy Policy',
      description: 'What landscapes collects (server logs, and analytics only with your consent), where it is processed, how long it is kept and your rights under the GDPR.',
      image: '/apple-touch-icon.png',
      path: '/privacy/',
    });
  }
}
