import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

@Component({
  standalone: true,
  imports: [FormsModule, RouterModule],
  selector: 'app-register',
  templateUrl: './register.component.html',
  styleUrl: '../../../shared/styles/auth-form.css'
})
export class RegisterComponent {

  cedula: string = '';
  name: string = '';
  telefono: string = '';
  email: string = '';
  password: string = '';
  verClave = false;

  register() {
    console.log('Register:', this.name, this.email, this.password);
  }
}
