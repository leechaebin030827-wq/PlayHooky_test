// src/renderer.js — 캔버스 드로잉 (프로토타입 draw() 로직 이식)

import { MAP_DATA, LINE_COLORS, FINAL_TARGET } from './data.js';

/**
 * 4방향 크롬 스타 아이콘 (프로토타입 drawStar 그대로)
 */
export function drawStar(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(size * 0.3, 0, 0, size);
        ctx.quadraticCurveTo(-size * 0.3, 0, 0, -size);
    }
    ctx.fill();
    ctx.restore();
}

/**
 * 매 프레임 호출되는 전체 렌더링 함수.
 * 프로토타입 draw() 안의 ctx 조작 블록을 그대로 옮김.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLCanvasElement} canvas
 * @param {object} cam     - { x, y, rotation, zoom }
 * @param {object} state   - { currentId, targetId, currentLine, isMoving, progress, pathHistory, gameState, isMapView }
 */
export function drawFrame(ctx, canvas, cam, state) {
    const { currentId, targetId, currentLine, isMoving, progress, pathHistory, gameState, isMapView } = state;
    const isOverview = isMapView || gameState === 'ending';

    // 배경
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    const pivotY = isOverview ? canvas.height / 2 : canvas.height * 0.82;
    ctx.translate(canvas.width / 2, pivotY);
    ctx.rotate(-cam.rotation);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // 1. 전체 선로망 (배경)
    Object.keys(MAP_DATA).forEach(id => {
        const node = MAP_DATA[id];
        if (node.connections) {
            node.connections.forEach(conn => {
                const next = MAP_DATA[conn.to];
                ctx.strokeStyle  = LINE_COLORS[conn.line];
                ctx.globalAlpha  = isMapView ? 0.25 : 0.08;
                ctx.lineWidth    = isMapView ? 25 : 15;
                ctx.beginPath();
                ctx.moveTo(node.x, node.y);
                ctx.lineTo(next.x, next.y);
                ctx.stroke();
            });
        }
    });
    ctx.globalAlpha = 1.0;

    // 2. 주행 기록
    ctx.lineCap = 'round';
    for (let i = 0; i < pathHistory.length - 1; i++) {
        const start = MAP_DATA[pathHistory[i].id];
        const end   = MAP_DATA[pathHistory[i + 1].id];
        ctx.strokeStyle = LINE_COLORS[pathHistory[i + 1].line];
        ctx.lineWidth   = isOverview ? 50 : 10;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
    }

    // 2-b. 현재 이동 중인 구간
    if (isMoving) {
        const start = MAP_DATA[currentId];
        const end   = MAP_DATA[targetId];
        ctx.strokeStyle = LINE_COLORS[currentLine];
        ctx.lineWidth   = isOverview ? 50 : 10;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(start.x + (end.x - start.x) * progress, start.y + (end.y - start.y) * progress);
        ctx.stroke();
    }

    // 3. 역 아이콘 및 라벨
    Object.keys(MAP_DATA).forEach(id => {
        const node      = MAP_DATA[id];
        const isVisited = pathHistory.some(p => p.id === id) || (isMoving && id === targetId);
        const isTarget  = id === FINAL_TARGET;

        if (isMapView || isVisited || isTarget) {
            const size  = isOverview ? 80 : (isTarget ? 20 : 12);
            const color = isTarget
                ? '#2563eb'
                : (isVisited ? '#000' : 'rgba(0,0,0,0.1)');
            drawStar(ctx, node.x, node.y, size, color);

            if (isOverview) {
                ctx.save();
                ctx.translate(node.x, node.y);
                ctx.font      = 'bold 150px Silkscreen';
                ctx.fillStyle = 'rgba(0,0,0,0.1)';
                ctx.textAlign = 'center';
                ctx.fillText(node.label, 0, 250);
                ctx.restore();
            } else if (!isMoving && id === currentId) {
                ctx.save();
                ctx.translate(node.x, node.y);
                ctx.rotate(cam.rotation);           // 화면 정방향으로 보정
                ctx.font      = 'bold 11px Silkscreen';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#000';
                ctx.fillText(node.label, 0, 40);
                ctx.restore();
            }
        }
    });

    // 4. 플레이어 유닛
    if (!isMapView && gameState !== 'ending') {
        const pPos = isMoving
            ? {
                x: MAP_DATA[currentId].x + (MAP_DATA[targetId].x - MAP_DATA[currentId].x) * progress,
                y: MAP_DATA[currentId].y + (MAP_DATA[targetId].y - MAP_DATA[currentId].y) * progress,
              }
            : MAP_DATA[currentId];

        ctx.fillStyle  = LINE_COLORS[currentLine];
        ctx.shadowBlur  = 20;
        ctx.shadowColor = ctx.fillStyle;
        ctx.fillRect(pPos.x - 5, pPos.y - 5, 10, 10);
        ctx.shadowBlur  = 0;
    }

    ctx.restore();
}
