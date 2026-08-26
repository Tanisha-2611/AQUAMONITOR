/**
 * AquaMonitor Modal & Dialog Manager
 */

const ModalManager = {
  activeModalId: null,

  open(modalId) {
    const overlay = document.getElementById('modal-overlay');
    const modalContent = document.getElementById(modalId);
    if (!overlay || !modalContent) return;

    // Hide all modal contents first
    document.querySelectorAll('.modal-window').forEach(m => m.style.display = 'none');
    
    modalContent.style.display = 'block';
    overlay.classList.add('active');
    this.activeModalId = modalId;
  },

  close() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.classList.remove('active');
    }
    this.activeModalId = null;
  },

  init() {
    const overlay = document.getElementById('modal-overlay');
    if (!overlay) return;

    // Close when clicking outside modal window
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.close();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeModalId) {
        this.close();
      }
    });

    // Wire up close buttons
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => this.close());
    });
  }
};

window.ModalManager = ModalManager;
document.addEventListener('DOMContentLoaded', () => {
  ModalManager.init();
});
