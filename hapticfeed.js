document.addEventListener('click', addHapticFeedback);

// Create audio context
let audioContext;

// Debounce flag
let isDebouncing = false;

// Volume control (0.0 to 1.0)
let hapticVolume = 0.2;

// Settings for enabling/disabling feedback
let hapticEnabled = true;
let soundEnabled = true;

// Function to initialize audio context
function initAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContext.state === 'suspended') {
            // Resume AudioContext on first user interaction
            document.addEventListener('click', () => {
                if (audioContext.state === 'suspended') {
                    audioContext.resume();
                }
            }, { once: true });
            document.addEventListener('touchstart', () => {
                if (audioContext.state === 'suspended') {
                    audioContext.resume();
                }
            }, { once: true });
        }
    }
}

// Function to create soft sound (uniform for all elements)
function createSoftSound() {
    initAudioContext();

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(440, audioContext.currentTime); // A4 note, 440Hz

    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(hapticVolume, audioContext.currentTime + 0.01);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.05);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.05);
}

// Function to set haptic feedback volume
function setHapticVolume(volume) {
    hapticVolume = Math.max(0, Math.min(1, volume));
}

// Function to check if element is interactive
function isInteractiveElement(element) {
    const interactiveElements = [
        'a', 'button', 'input', 'select', 'textarea', 'label',
        '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="radio"]',
        '[role="switch"]', '[role="tab"]', '[role="menuitem"]'
    ];
    return interactiveElements.includes(element.tagName.toLowerCase()) || 
           interactiveElements.some(selector => element.matches(selector)) ||
           element.classList.contains('interactive') ||
           element.classList.contains('hamburger') ||
           element.getAttribute('tabindex') === '0';
}

// Function to add haptic feedback
function addHapticFeedback(event) {
    if (isDebouncing) return;
    isDebouncing = true;

    let target = event.target;

    // Check if the clicked element or its parent is interactive
    while (target && target !== document.body) {
        if (isInteractiveElement(target)) {
            if (hapticEnabled && 'vibrate' in navigator) {
                navigator.vibrate(50); // Uniform 50ms vibration
            }
            if (soundEnabled) {
                createSoftSound(); // Uniform sine wave sound
            }
            break;
        }
        target = target.parentElement;
    }

    // Reset debounce after a short delay
    setTimeout(() => {
        isDebouncing = false;
    }, 100);
}

// Wrap toggleSidebar to add uniform haptic feedback
const originalToggleSidebar = toggleSidebar || function() {};
toggleSidebar = function(event) {
    originalToggleSidebar.call(this, event); // Call original function
    if (hapticEnabled && 'vibrate' in navigator) {
        navigator.vibrate(50); // Uniform 50ms vibration
    }
    if (soundEnabled) {
        createSoftSound(); // Uniform sine wave sound
    }
};

// Attach event listeners for other interactive elements
document.addEventListener('click', addHapticFeedback);
document.addEventListener('touchstart', addHapticFeedback);


function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    let newColor = document.body.classList.contains('dark-mode') ? '#212121' : '#F8F7F6';

    // Update the meta tag content
    metaThemeColor.setAttribute('content', newColor);

    // Force the browser to reapply it
    metaThemeColor.parentNode.removeChild(metaThemeColor);

    const newMeta = document.createElement('meta');
    newMeta.name = 'theme-color';
    newMeta.content = newColor;
    document.head.appendChild(newMeta);

    saveProgress();
}
