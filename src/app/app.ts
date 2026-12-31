import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DialogoHost } from './ui/dialogo';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, DialogoHost],
  template: '<router-outlet /><app-dialogo />',
})
export class App {}
