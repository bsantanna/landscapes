import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieConsent } from '../consent/cookie-consent';
import { AGENT_LAB_URL, COMPANY_URL, ISSUES_URL, REPO_URL } from '../site-config';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
})
export class SiteFooter {
  protected readonly consent = inject(CookieConsent);
  protected readonly repoUrl = REPO_URL;
  protected readonly issuesUrl = ISSUES_URL;
  protected readonly agentLabUrl = AGENT_LAB_URL;
  protected readonly companyUrl = COMPANY_URL;
  protected readonly licenseUrl = `${REPO_URL}/blob/main/LICENSE`;
}
