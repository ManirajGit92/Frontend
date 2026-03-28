import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormArray, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Api } from '../api';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private router = inject(Router);

  isLoading = signal(true);
  isSaving = signal(false);
  saveMessage = signal('');
  username = signal('');
  email = signal('');
  activeTab = signal('builder');

  // Webpage Builder
  builderForm = this.fb.group({
    headerInfo: [''],
    menuInfo: this.fb.array([]),
    homeSection: [''],
    aboutUsSection: [''],
    servicesProductsSection: [''],
    teamsSection: [''],
    contactUsSection: [''],
    footerInfo: [''],
    additionalSections: this.fb.array([])
  });

  // FAQs
  faqs = signal<any[]>([]);
  faqForm = this.fb.group({
    id: [0],
    question: ['', Validators.required],
    answer: ['', Validators.required]
  });

  // Chat History
  chatHistory = signal<any[]>([]);

  // Security
  securityForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: [''],
    username: ['']
  });

  ngOnInit() {
    const userStr = localStorage.getItem('user');
    if (!userStr || !localStorage.getItem('token')) {
      this.router.navigate(['/home']);
      return;
    }
    const user = JSON.parse(userStr);
    this.username.set(user.username);
    this.email.set(user.email);
    
    this.securityForm.patchValue({
      email: user.email,
      username: user.username
    });

    this.loadWebpage();
  }

  setTab(tab: string) {
    this.activeTab.set(tab);
    if (tab === 'faqs') this.loadFAQs();
    if (tab === 'history') this.loadHistory();
  }

  // --- Webpage Builder Methods ---
  loadWebpage() {
    this.isLoading.set(true);
    this.api.getMyWebpage().subscribe({
      next: (data) => {
        this.populateForm(data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  get menuInfo() { return this.builderForm.get('menuInfo') as FormArray; }
  get additionalSections() { return this.builderForm.get('additionalSections') as FormArray; }

  addMenuItem(label = '', link = '') { this.menuInfo.push(this.fb.group({ label, link })); }
  removeMenuItem(index: number) { this.menuInfo.removeAt(index); }
  addSection(title = '', content = '') { this.additionalSections.push(this.fb.group({ title, content })); }
  removeSection(index: number) { this.additionalSections.removeAt(index); }

  private populateForm(data: any) {
    this.builderForm.patchValue({
      headerInfo: data.headerInfo,
      homeSection: data.homeSection,
      aboutUsSection: data.aboutUsSection,
      servicesProductsSection: data.servicesProductsSection,
      teamsSection: data.teamsSection,
      contactUsSection: data.contactUsSection,
      footerInfo: data.footerInfo,
    });
    this.menuInfo.clear();
    this.additionalSections.clear();
    try {
      JSON.parse(data.menuInfo || '[]').forEach((m: any) => this.addMenuItem(m.label, m.link));
      JSON.parse(data.additionalSections || '[]').forEach((sec: any) => this.addSection(sec.title, sec.content));
    } catch(e) {}
  }

  onSaveWebpage() {
    this.isSaving.set(true);
    const val = this.builderForm.value;
    const payload = { ...val, menuInfo: JSON.stringify(val.menuInfo), additionalSections: JSON.stringify(val.additionalSections) };
    this.api.updateMyWebpage(payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.showToast('Webpage saved successfully!');
      },
      error: () => this.isSaving.set(false)
    });
  }

  // --- FAQ Methods ---
  loadFAQs() {
    this.api.getFAQs().subscribe(data => this.faqs.set(data));
  }

  onSaveFAQ() {
    if (this.faqForm.valid) {
      this.api.manageFAQ(this.faqForm.value).subscribe(() => {
        this.loadFAQs();
        this.faqForm.reset({ id: 0 });
        this.showToast('FAQ saved!');
      });
    }
  }

  editFAQ(faq: any) {
    this.faqForm.patchValue(faq);
  }

  deleteFAQ(id: number) {
    if (confirm('Delete this FAQ?')) {
      this.api.deleteFAQ(id).subscribe(() => this.loadFAQs());
    }
  }

  // --- Chat History Methods ---
  loadHistory() {
    this.api.getChatHistory().subscribe(data => this.chatHistory.set(data));
  }

  // --- Security Methods ---
  onUpdateProfile() {
    if (this.securityForm.valid) {
      this.api.updateProfile(this.securityForm.value).subscribe({
        next: (res: any) => {
          this.showToast('Profile updated!');
          this.username.set(res.username);
          this.email.set(res.email);
          // Update stored user
          const user = JSON.parse(localStorage.getItem('user') || '{}');
          user.username = res.username;
          user.email = res.email;
          localStorage.setItem('user', JSON.stringify(user));
        },
        error: (err) => alert(err.error || 'Update failed')
      });
    }
  }

  private showToast(msg: string) {
    this.saveMessage.set(msg);
    setTimeout(() => this.saveMessage.set(''), 3000);
  }

  logout() {
    localStorage.clear();
    this.router.navigate(['/home']);
  }
}
