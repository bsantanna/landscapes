import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../seo/seo';
import { ISSUES_URL, REPO_URL } from '../site-config';

@Component({
  selector: 'app-terms-page',
  imports: [RouterLink],
  templateUrl: './terms-page.html',
})
export class TermsPage {
  protected readonly issuesUrl = ISSUES_URL;
  protected readonly licenseUrl = `${REPO_URL}/blob/main/LICENSE`;

  constructor() {
    inject(Seo).setPageMeta({
      title: 'Terms of Use',
      description: 'The terms for using landscapes, an informative benchmark of local language models: content as-is, trademarks of their owners, no affiliation.',
      image: '/apple-touch-icon.png',
      path: '/terms/',
    });
  }
}
