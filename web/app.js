/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║              MARCH ROVER - Frontend Control Application                      ║
 * ║                     The Fun Part - Where You Drive! 🚗                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 * 
 * Welcome to the frontend! This is what makes your rover go vroom vroom! 🏎️
 * 
 * What's happening here:
 *   🔗 WebSocket Magic - Connects to the Python bridge for real-time control
 *   🎮 Button & Keyboard Controls - Press buttons or use WASD/Arrow keys
 *   📊 Smooth Ramping - No jerky movements, nice and smooth acceleration
 *   🔄 Auto-Reconnect - Lost connection? We'll get it back automatically!
 *   📱 Mobile Friendly - Works great on phones and tablets too
 * 
 * Pro Tips:
 *   - Use SPACE to toggle between ARMED/DISARMED modes
 *   - ESC is your emergency stop - use it if things go sideways!
 *   - Q and E give you cool diagonal movement (differential drive)
 * 
 * Author: Abiral Saba (@Abiralsaba)
 * Project: MARCH ROVER Controller  
 * License: MIT - Share the love! 💕
 */

(function () {
    'use strict';

    // Configuration
    const CONFIG = {
        WS_URL: `ws://${window.location.hostname || 'localhost'}:8765`,
        RECONNECT_INTERVAL: 3000,
        TELEMETRY_INTERVAL: 100,
        MAX_LINEAR_SPEED: 1.0,
        MAX_ANGULAR_SPEED: 1.0,
        ACCELERATION_STEP: 0.02,
        DECELERATION_STEP: 0.3
    };

    // Application State
    const state = {
        mode: 'manual',
        linearX: 0,
        angularZ: 0,
        targetLinearX: 0,
        targetAngularZ: 0,
        connected: false,
        emergencyStop: false,
        activeButtons: new Set(),
        ws: null,
        reconnectTimer: null,
        rampingInterval: null
    };

    // DOM Elements
    const elements = {};

    /**
     * Initialize DOM element references
     */
    function initializeElements() {
        elements.connectionStatus = document.getElementById('connection-status');
        elements.statusText = elements.connectionStatus?.querySelector('.status-text');
        elements.linearX = document.getElementById('linear-x');
        elements.angularZ = document.getElementById('angular-z');
        elements.modeIndicator = document.getElementById('mode-indicator');
        elements.modeIcon = elements.modeIndicator?.querySelector('.mode-icon');
        elements.modeText = elements.modeIndicator?.querySelector('.mode-text');
        elements.modeBtn = document.getElementById('btn-mode');
        elements.modeBtnText = elements.modeBtn?.querySelector('.mode-btn-text');
        elements.emergencyBtn = document.getElementById('btn-emergency');
        elements.helpToggle = document.getElementById('help-toggle');
        elements.helpContent = document.getElementById('help-content');

        // Direction buttons
        elements.directionButtons = document.querySelectorAll('.direction-btn');
    }

    /**
     * WebSocket Connection Management
     */
    function connectWebSocket() {
        if (state.ws && state.ws.readyState === WebSocket.OPEN) return;

        updateConnectionStatus('connecting');

        try {
            state.ws = new WebSocket(CONFIG.WS_URL);

            state.ws.onopen = handleWebSocketOpen;
            state.ws.onclose = handleWebSocketClose;
            state.ws.onerror = handleWebSocketError;
            state.ws.onmessage = handleWebSocketMessage;
        } catch (error) {
            console.error('WebSocket connection failed:', error);
            scheduleReconnect();
        }
    }

    function handleWebSocketOpen() {
        console.log('🔗 WebSocket connected');
        state.connected = true;
        updateConnectionStatus('connected');
        clearTimeout(state.reconnectTimer);

        // Send current mode on connect
        sendMessage({ mode: state.mode });
    }

    function handleWebSocketClose(event) {
        console.log('🔌 WebSocket disconnected', event.code, event.reason);
        state.connected = false;
        updateConnectionStatus('disconnected');
        scheduleReconnect();
    }

    function handleWebSocketError(error) {
        console.error('❌ WebSocket error:', error);
        state.connected = false;
        updateConnectionStatus('disconnected');
    }

    function handleWebSocketMessage(event) {
        try {
            const data = JSON.parse(event.data);

            if (data.error) {
                console.error('Server error:', data.error);
                return;
            }

            // Update telemetry display
            if (typeof data.linear_x === 'number') {
                updateTelemetry('linear', data.linear_x);
            }
            if (typeof data.angular_z === 'number') {
                updateTelemetry('angular', data.angular_z);
            }
            if (data.mode) {
                updateModeDisplay(data.mode);
            }
            if (typeof data.emergency_stop === 'boolean') {
                state.emergencyStop = data.emergency_stop;
                updateEmergencyDisplay();
            }
        } catch (error) {
            console.error('Failed to parse message:', error);
        }
    }

    function scheduleReconnect() {
        if (state.reconnectTimer) return;

        console.log(`🔄 Reconnecting in ${CONFIG.RECONNECT_INTERVAL / 1000}s...`);
        state.reconnectTimer = setTimeout(() => {
            state.reconnectTimer = null;
            connectWebSocket();
        }, CONFIG.RECONNECT_INTERVAL);
    }

    function sendMessage(data) {
        if (state.ws && state.ws.readyState === WebSocket.OPEN) {
            state.ws.send(JSON.stringify(data));
        }
    }

    /**
     * UI Update Functions
     */
    function updateConnectionStatus(status) {
        if (!elements.connectionStatus) return;

        elements.connectionStatus.classList.remove('connected', 'connecting', 'disconnected');
        elements.connectionStatus.classList.add(status);

        const statusTexts = {
            connected: 'Connected',
            connecting: 'Connecting...',
            disconnected: 'Disconnected'
        };

        if (elements.statusText) {
            elements.statusText.textContent = statusTexts[status] || 'Unknown';
        }
    }

    function updateTelemetry(type, value) {
        const formattedValue = value.toFixed(2);

        if (type === 'linear' && elements.linearX) {
            elements.linearX.textContent = formattedValue;
            state.linearX = value;
        } else if (type === 'angular' && elements.angularZ) {
            elements.angularZ.textContent = formattedValue;
            state.angularZ = value;
        }
    }

    function updateModeDisplay(mode) {
        state.mode = mode;
        const isArmed = mode === 'auto';

        // Update mode indicator
        if (elements.modeIndicator) {
            elements.modeIndicator.classList.toggle('armed', isArmed);
        }
        if (elements.modeIcon) {
            elements.modeIcon.textContent = isArmed ? '▶' : '⏹';
        }
        if (elements.modeText) {
            elements.modeText.textContent = isArmed ? 'ARMED' : 'DISARMED';
        }

        // Update mode button
        if (elements.modeBtn) {
            elements.modeBtn.classList.toggle('armed', isArmed);
        }
        if (elements.modeBtnText) {
            elements.modeBtnText.textContent = isArmed ? 'ARMED' : 'DISARMED';
        }

        // Enable/disable direction buttons
        elements.directionButtons.forEach(btn => {
            btn.disabled = !isArmed;
        });
    }

    function updateEmergencyDisplay() {
        if (elements.emergencyBtn) {
            elements.emergencyBtn.classList.toggle('active', state.emergencyStop);
        }
    }

    /**
     * Velocity Ramping
     */
    function startRampingLoop() {
        if (state.rampingInterval) return;

        state.rampingInterval = setInterval(() => {
            let changed = false;

            // Ramp linear velocity
            const linearDiff = state.targetLinearX - state.linearX;
            if (Math.abs(linearDiff) > 0.01) {
                const movingToZero = state.targetLinearX === 0 || Math.abs(state.targetLinearX) < Math.abs(state.linearX);
                const step = movingToZero ? CONFIG.DECELERATION_STEP : CONFIG.ACCELERATION_STEP;

                if (linearDiff > 0) {
                    state.linearX = Math.min(state.linearX + step, state.targetLinearX, CONFIG.MAX_LINEAR_SPEED);
                } else {
                    state.linearX = Math.max(state.linearX - step, state.targetLinearX, -CONFIG.MAX_LINEAR_SPEED);
                }
                changed = true;
            } else if (state.linearX !== state.targetLinearX) {
                state.linearX = state.targetLinearX;
                changed = true;
            }

            // Ramp angular velocity
            const angularDiff = state.targetAngularZ - state.angularZ;
            if (Math.abs(angularDiff) > 0.01) {
                const movingToZero = state.targetAngularZ === 0 || Math.abs(state.targetAngularZ) < Math.abs(state.angularZ);
                let step = movingToZero ? CONFIG.DECELERATION_STEP : CONFIG.ACCELERATION_STEP;

                // Proportional step for diagonal movement
                if (!movingToZero && Math.abs(state.targetAngularZ) === 0.5 && Math.abs(state.targetLinearX) === 1.0) {
                    step = CONFIG.ACCELERATION_STEP * 0.5;
                } else if (!movingToZero && state.targetLinearX === 0 && Math.abs(state.targetAngularZ) === 0.5) {
                    step = CONFIG.ACCELERATION_STEP * 0.8;
                }

                if (angularDiff > 0) {
                    state.angularZ = Math.min(state.angularZ + step, state.targetAngularZ, CONFIG.MAX_ANGULAR_SPEED);
                } else {
                    state.angularZ = Math.max(state.angularZ - step, state.targetAngularZ, -CONFIG.MAX_ANGULAR_SPEED);
                }
                changed = true;
            } else if (state.angularZ !== state.targetAngularZ) {
                state.angularZ = state.targetAngularZ;
                changed = true;
            }

            // Send velocity command continuously to keep rover moving
            sendMessage({ linear: state.linearX, angular: state.angularZ });
            if (changed) {
                updateTelemetry('linear', state.linearX);
                updateTelemetry('angular', state.angularZ);
            }
        }, 50);
    }

    /**
     * Button Press Handlers
     */
    function handleDirectionStart(button) {
        if (state.mode !== 'auto' || state.emergencyStop) return;

        const linear = parseFloat(button.dataset.linear) || 0;
        const angular = parseFloat(button.dataset.angular) || 0;

        state.targetLinearX = linear;
        state.targetAngularZ = angular;

        button.classList.add('active');
        state.activeButtons.add(button.id);
    }

    function handleDirectionEnd(button) {
        button.classList.remove('active');
        state.activeButtons.delete(button.id);

        // Only stop if no other buttons are pressed
        if (state.activeButtons.size === 0) {
            state.targetLinearX = 0;
            state.targetAngularZ = 0;
        }
    }

    function toggleMode() {
        const newMode = state.mode === 'manual' ? 'auto' : 'manual';
        state.mode = newMode;

        // Stop when switching modes
        state.targetLinearX = 0;
        state.targetAngularZ = 0;

        sendMessage({ mode: newMode });
        updateModeDisplay(newMode);
    }

    function triggerEmergencyStop() {
        state.emergencyStop = true;
        state.targetLinearX = 0;
        state.targetAngularZ = 0;
        state.mode = 'manual';

        sendMessage({ emergency_stop: true });
        updateEmergencyDisplay();
        updateModeDisplay('manual');

        // Clear all active buttons
        elements.directionButtons.forEach(btn => {
            btn.classList.remove('active');
        });
        state.activeButtons.clear();
    }

    function releaseEmergencyStop() {
        state.emergencyStop = false;
        sendMessage({ emergency_stop: false });
        updateEmergencyDisplay();
    }

    /**
     * Keyboard Controls
     */
    const keyButtonMap = {
        'KeyW': 'btn-up',
        'ArrowUp': 'btn-up',
        'KeyS': 'btn-down',
        'ArrowDown': 'btn-down',
        'KeyA': 'btn-left',
        'ArrowLeft': 'btn-left',
        'KeyD': 'btn-right',
        'ArrowRight': 'btn-right',
        'KeyQ': 'btn-diff-left',
        'KeyE': 'btn-diff-right'
    };

    function handleKeyDown(event) {
        // Ignore if typing in input
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

        // Space toggles mode
        if (event.code === 'Space') {
            event.preventDefault();
            toggleMode();
            return;
        }

        // Escape triggers emergency stop
        if (event.code === 'Escape') {
            event.preventDefault();
            triggerEmergencyStop();
            return;
        }

        // Direction keys
        const buttonId = keyButtonMap[event.code];
        if (buttonId && !event.repeat) {
            event.preventDefault();
            const button = document.getElementById(buttonId);
            if (button && !button.disabled) {
                handleDirectionStart(button);
            }
        }
    }

    function handleKeyUp(event) {
        const buttonId = keyButtonMap[event.code];
        if (buttonId) {
            event.preventDefault();
            const button = document.getElementById(buttonId);
            if (button) {
                handleDirectionEnd(button);
            }
        }
    }

    /**
     * Event Listeners Setup
     */
    function setupEventListeners() {
        // Direction buttons - touch and mouse events
        elements.directionButtons.forEach(button => {
            // Mouse events
            button.addEventListener('mousedown', (e) => {
                e.preventDefault();
                handleDirectionStart(button);
            });

            button.addEventListener('mouseup', () => handleDirectionEnd(button));
            button.addEventListener('mouseleave', () => handleDirectionEnd(button));

            // Touch events
            button.addEventListener('touchstart', (e) => {
                e.preventDefault();
                handleDirectionStart(button);
            }, { passive: false });

            button.addEventListener('touchend', (e) => {
                e.preventDefault();
                handleDirectionEnd(button);
            });

            button.addEventListener('touchcancel', () => handleDirectionEnd(button));
        });

        // Mode button
        if (elements.modeBtn) {
            elements.modeBtn.addEventListener('click', toggleMode);
        }

        // Emergency button
        if (elements.emergencyBtn) {
            elements.emergencyBtn.addEventListener('click', () => {
                if (state.emergencyStop) {
                    releaseEmergencyStop();
                } else {
                    triggerEmergencyStop();
                }
            });
        }

        // Help toggle
        if (elements.helpToggle && elements.helpContent) {
            elements.helpToggle.addEventListener('click', () => {
                elements.helpToggle.classList.toggle('open');
                elements.helpContent.classList.toggle('open');
            });
        }

        // Keyboard events
        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('keyup', handleKeyUp);

        // Visibility change - reconnect when page becomes visible
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && !state.connected) {
                connectWebSocket();
            }
        });

        // Handle page unload
        window.addEventListener('beforeunload', () => {
            if (state.ws) {
                sendMessage({ stop: true });
                state.ws.close();
            }
        });
    }

    /**
     * Initialize Application
     */
    function init() {
        console.log('🚀 Rover Control System initializing...');

        initializeElements();
        setupEventListeners();
        startRampingLoop();
        connectWebSocket();

        // Initial UI state
        updateModeDisplay('manual');
        updateConnectionStatus('disconnected');

        console.log('✅ Rover Control System ready');
        console.log('📡 Connecting to:', CONFIG.WS_URL);
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
