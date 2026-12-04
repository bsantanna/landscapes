import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { SiteHeader } from './layout/site-header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader],
  templateUrl: './app.html',
})
export class App {}
