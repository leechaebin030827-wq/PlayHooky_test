// src/engine.js — 카메라 보간 및 수학 유틸

import { MAP_DATA, FINAL_TARGET } from './data.js';

const LERP_SMOOTH = 0.025;

export function getDistance(n1Id, n2Id) {
    const n1 = MAP_DATA[n1Id];
    const n2 = MAP_DATA[n2Id];
    return Math.sqrt(Math.pow(n2.x - n1.x, 2) + Math.pow(n2.y - n1.y, 2));
}

export function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff >  Math.PI) diff -= Math.PI * 2;
    return a + diff * t;
}

/**
 * 프로토타입의 updateCamera() 로직을 그대로 이식.
 * cam 객체를 직접 변경(mutate)한다.
 *
 * @param {object} cam      - { x, y, rotation, targetRotation, zoom, targetZoom }
 * @param {object} state    - { currentId, targetId, isMoving, progress, isMapView, gameState }
 * @param {HTMLCanvasElement} canvas
 */
export function updateCamera(cam, state) {
    const { currentId, targetId, isMoving, progress, isMapView, gameState } = state;
    const startNode = MAP_DATA[currentId];
    const endNode   = MAP_DATA[targetId];

    let charPos;
    const isOverview = isMapView || gameState === 'ending';

    if (isOverview) {
        // 전체 맵 중심 계산
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        Object.values(MAP_DATA).forEach(n => {
            minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
            minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
        });
        charPos = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
        cam.targetRotation = 0;
        cam.targetZoom     = 0.055;
    } else if (isMoving) {
        charPos = {
            x: startNode.x + (endNode.x - startNode.x) * progress,
            y: startNode.y + (endNode.y - startNode.y) * progress,
        };
        cam.targetRotation = Math.atan2(endNode.y - startNode.y, endNode.x - startNode.x) + Math.PI / 2;
        cam.targetZoom     = 4.2;
    } else {
        charPos        = startNode;
        cam.targetZoom = 3.8;
    }

    const lerpSpeed = isOverview ? 0.02 : LERP_SMOOTH;
    cam.x        += (charPos.x - cam.x) * lerpSpeed;
    cam.y        += (charPos.y - cam.y) * lerpSpeed;
    cam.rotation  = lerpAngle(cam.rotation, cam.targetRotation, isOverview ? 0.01 : 0.012);
    cam.zoom     += (cam.targetZoom - cam.zoom) * 0.02;
}
