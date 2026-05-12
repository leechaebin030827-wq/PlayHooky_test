// src/popups.js - 이동 중 뜨는 팝업 관리 시스템

import { POPUP_CONTENTS } from './data.js';

let scheduledPopups = [];

export function setupTransitPopups(fromId, toId, pathHistory) {
    scheduledPopups = [];
    
    const matchedPriorities = [];
    const randoms = [];

    POPUP_CONTENTS.forEach(p => {
        if (p.trigger === 'random') {
            randoms.push(p);
        } else if (p.trigger === 'route') {
            const isMatch = p.routes.some(r => 
                (r.length === 2 && ((r[0] === fromId && r[1] === toId) || (r[0] === toId && r[1] === fromId))) ||
                (r.length === 1 && (fromId === r[0] || toId === r[0]))
            );
            if (isMatch) matchedPriorities.push(p);
        } else if (p.trigger === 'condition') {
            if (p.condition === 'long_transit' && pathHistory.length > 5) {
                matchedPriorities.push(p);
            }
        }
    });

    const selected = [];
    const shuffle = arr => arr.sort(() => 0.5 - Math.random());
    
    // Separate notis to ensure they appear frequently
    const notis = randoms.filter(p => p.type === 'noti');
    const otherRandoms = randoms.filter(p => p.type !== 'noti');

    shuffle(matchedPriorities);
    shuffle(notis);
    shuffle(otherRandoms);

    // Pick priorities if available
    for (let i = 0; i < matchedPriorities.length && selected.length < 2; i++) selected.push(matchedPriorities[i]);
    
    // Force 2~3 phone notifications per transit
    const notiCount = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notis.length && i < notiCount; i++) selected.push(notis[i]);
    
    // Fill the rest with general randoms (total 5~7 popups)
    const targetCount = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < otherRandoms.length && selected.length < targetCount; i++) selected.push(otherRandoms[i]);
    
    shuffle(selected);

    if (selected.length > 0) {
        const segment = 0.75 / selected.length;
        selected.forEach((popup, i) => {
            const baseProgress = 0.1 + (i * segment);
            const randomOffset = Math.random() * segment * 0.5;
            const isLeft = (i % 2) === 0;
            const slotPhase = i % 4;
            const topPercent = (slotPhase === 0 || slotPhase === 3)
                ? 10 + Math.random() * 10
                : 40 + Math.random() * 10;

            scheduledPopups.push({
                popup,
                progressThreshold: baseProgress + randomOffset,
                isLeft,
                topPercent
            });
        });
    }
}

export function updateTransitPopups(progress) {
    if (scheduledPopups.length === 0) return;
    const layer = document.getElementById('popup-layer');
    if (!layer) return;
    for (let i = scheduledPopups.length - 1; i >= 0; i--) {
        if (progress >= scheduledPopups[i].progressThreshold) {
            renderPopup(scheduledPopups[i], layer);
            scheduledPopups.splice(i, 1);
        }
    }
}

export function clearTransitPopups() {
    scheduledPopups = [];
}

function renderPopup(item, container) {
    const popup = item.popup;
    const el = document.createElement('div');
    const isLeft = item.isLeft;

    el.style.position = 'absolute';
    el.style.opacity = '0';

    // 화면 중앙에 더 가깝게 — 좌우 15~25% 영역
    if (isLeft) {
        el.style.left = (12 + Math.random() * 8) + '%';
    } else {
        el.style.right = (12 + Math.random() * 8) + '%';
    }
    el.style.top = `${item.topPercent}%`;

    const startY = -40 - Math.random() * 30;
    const endY   = 160 + Math.random() * 60;

    el.style.transform = `translateY(${startY}px)`;
    el.style.transition = 'opacity 0.9s ease-out, transform 7s linear';

    if (popup.type === 'noti') {
        el.style.cssText += `
            background: #ffffff;
            border-top: 1px solid #e0e0e0;
            border-bottom: 1px solid #e0e0e0;
            padding: 20px 28px;
            display: flex;
            align-items: center;
            gap: 20px;
            width: 400px;
            z-index: 50;
            pointer-events: auto;
        `;
        el.innerHTML = `
            <div style="flex:1;overflow:hidden;">
                <div style="font-family:'DM Mono',monospace;font-size:12px;font-weight:600;letter-spacing:0.25em;color:#aaaaaa;text-transform:uppercase;margin-bottom:8px;">메시지</div>
                <div style="font-family:'DM Sans',sans-serif;font-size:24px;font-weight:500;color:#111111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${popup.text}</div>
            </div>
            <div style="font-family:'DM Mono',monospace;font-size:11px;font-weight:500;color:#cccccc;letter-spacing:0.1em;flex-shrink:0;">NOW</div>
        `;
    } else if (popup.type === 'gif') {
        el.style.cssText += `
            background: #ffffff;
            border: 1px solid #e0e0e0;
            padding: 16px 16px 32px;
            width: 300px;
            z-index: 40;
            pointer-events: auto;
        `;
        el.innerHTML = `
            <div style="width:100%;aspect-ratio:1;background:#f5f5f5;display:flex;align-items:center;justify-content:center;font-size:72px;margin-bottom:14px;overflow:hidden;position:relative;">
                ${popup.asset ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;filter:grayscale(1) opacity(0.45);">${popup.asset}</div>` : ''}
                <div style="position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.6),transparent);transform:translateX(-100%);animation:shimmer 2.5s infinite;"></div>
            </div>
            <div style="font-family:'DM Sans',sans-serif;font-size:18px;font-weight:500;font-style:italic;text-align:center;color:#999999;line-height:1.6;">${popup.text}</div>
        `;
    } else if (popup.type === 'text') {
        el.style.width = '420px';
        el.style.zIndex = '40';
        el.style.pointerEvents = 'none';
        el.style.display = 'flex';
        el.style.justifyContent = isLeft ? 'flex-start' : 'flex-end';
        el.innerHTML = `
            <span style="display:inline-block;font-family:'DM Sans',sans-serif;font-size:24px;font-weight:500;font-style:italic;color:#111111;padding:20px 0;border-top:1px solid #e0e0e0;border-bottom:1px solid #e0e0e0;max-width:100%;text-align:left;line-height:1.75;letter-spacing:0.01em;">
                ${popup.text}
            </span>
        `;
    }

    container.appendChild(el);

    requestAnimationFrame(() => {
        setTimeout(() => {
            el.style.opacity = '1';
            el.style.transform = `translateY(${endY}px)`;
        }, 50);
    });

    setTimeout(() => {
        el.style.transition = 'opacity 1.2s ease-in, transform 7s linear';
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 1200);
    }, 4800);
}
