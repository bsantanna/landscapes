import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { connectClarity } from './consent/clarity';
import { ConsentBanner } from './consent/consent-banner';
import { SiteFooter } from './layout/site-footer';
import { SiteHeader } from './layout/site-header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, ConsentBanner],
  templateUrl: './app.html',
})
export class App {
  constructor() {
    // Microsoft Clarity, only once the visitor accepts (see consent/).
    connectClarity();
  }
}
