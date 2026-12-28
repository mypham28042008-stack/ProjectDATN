import { useEffect, useRef } from 'react';

interface CardBox {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  hasData: boolean;
  col: number;
}

interface Feather {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
  isDark: boolean;
}

export default function StickmanBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let groundY = height - 8;
    let animationFrameId: number;

    const state = {
      isDark: document.body.classList.contains('dark-mode'),
      gravity: 0.34,
      time: 0,
      mouseX: -1000,
      mouseY: -1000,
      mouseActiveTimer: 0,
    };

    const observer = new MutationObserver(() => {
      state.isDark = document.body.classList.contains('dark-mode');
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    function getColors() {
      return {
        ink: state.isDark ? 'rgba(244, 244, 245, 0.58)' : 'rgba(24, 24, 27, 0.52)',
        inkBold: state.isDark ? 'rgba(255, 255, 255, 0.9)' : 'rgba(9, 9, 11, 0.85)',
        headFill: state.isDark ? '#1f2937' : '#ffffff',
        accent: state.isDark ? 'rgba(56, 189, 248, 0.8)' : 'rgba(37, 99, 235, 0.7)',
        owlDark: state.isDark ? '#f4f4f5' : '#18181b',
        owlLight: state.isDark ? '#1f2937' : '#ffffff',
        owlBeak: state.isDark ? '#fbbf24' : '#d97706',
      };
    }

    let contentCards: CardBox[] = [];
    let verticalGutters: number[] = [];
    let stickFigures: StickFigure[] = [];
    let owl: Owl | null = null;
    let feathers: Feather[] = [];

    function getColIndex(x: number): number {
      if (x < width * 0.33) return 0;
      if (x < width * 0.66) return 1;
      return 2;
    }

    function scanLayoutGeometry() {
      const cardSelectors = [
        '.stat-card',
        '.chart-box',
        '.data-card',
        '.chart-container',
        '.feature-table-container',
        '.monitor-card',
        '.events-table-container',
        '.blocked-list-container',
        '.status-card',
        '.upload-container',
        '.history-container',
      ];

      const elements = document.querySelectorAll(cardSelectors.join(','));
      const boxes: CardBox[] = [];
      const seenRects: DOMRect[] = [];

      elements.forEach((el, idx) => {
        const rect = el.getBoundingClientRect();
        if (
          rect.width < 80 ||
          rect.height < 35 ||
          rect.bottom < 70 ||
          rect.top > height - 10
        ) {
          return;
        }

        const isDup = seenRects.some(
          (r) => Math.abs(r.top - rect.top) < 10 && Math.abs(r.left - rect.left) < 10
        );
        if (isDup) return;
        seenRects.push(rect);

        const text = el.textContent || '';
        const hasData = /\d+/.test(text) || el.querySelector('table, canvas') !== null;

        boxes.push({
          id: `card-${idx}`,
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          hasData,
          col: getColIndex(rect.left + rect.width / 2),
        });
      });

      contentCards = boxes;

      const gutters = new Set<number>([14, width - 14]);
      boxes.forEach((b1) => {
        if (b1.left > 24) gutters.add(Math.round(b1.left - 8));
        if (b1.right < width - 24) gutters.add(Math.round(b1.right + 8));

        boxes.forEach((b2) => {
          const gap = b2.left - b1.right;
          if (gap >= 10 && gap <= 40) {
            gutters.add(Math.round(b1.right + gap / 2));
          }
        });
      });

      verticalGutters = Array.from(gutters).sort((a, b) => a - b);
    }

    function isInsideAnyCard(x: number, y: number, padX = 8, padTop = 4, padBottom = 8): CardBox | null {
      for (const c of contentCards) {
        if (
          x > c.left + padX &&
          x < c.right - padX &&
          y > c.top + padTop &&
          y < c.bottom + padBottom
        ) {
          return c;
        }
      }
      return null;
    }

    function drawSketchLine(x1: number, y1: number, x2: number, y2: number, lineWidth = 1.7, wobble = 0.3) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(x1, y1);
      const midX = (x1 + x2) / 2 + Math.sin(x1 * 0.06 + state.time * 0.04) * wobble;
      const midY = (y1 + y2) / 2 + Math.cos(y1 * 0.06 + state.time * 0.04) * wobble;
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();
    }

    // ==========================================
    // NGƯỜI QUE (3 NHÂN VẬT RẢI ĐỀU 3 CỘT)
    // ==========================================
    class StickFigure {
      x: number;
      y: number;
      vx: number;
      vy: number;
      onGround: boolean;
      facing: number;
      runCycle: number;
      action: 'run' | 'point' | 'guide' | 'sit';
      actionTimer: number;
      isFlipping: boolean;
      flipAngle: number;
      currentCard: CardBox | null;
      preferredCol: number;
      scale: number;

      constructor(x: number, y: number, preferredCol: number) {
        this.x = x;
        this.y = y;
        this.preferredCol = preferredCol;
        this.vx = (Math.random() > 0.5 ? 1 : -1) * 0.65;
        this.vy = 0;
        this.onGround = false;
        this.facing = this.vx >= 0 ? 1 : -1;
        this.runCycle = Math.random() * Math.PI * 2;
        this.action = 'run';
        this.actionTimer = Math.floor(Math.random() * 140 + 80);
        this.isFlipping = false;
        this.flipAngle = 0;
        this.currentCard = null;
        this.scale = 0.76;
      }

      jump(force = -7.0, doFlip = false) {
        if (this.onGround) {
          this.vy = force;
          this.onGround = false;
          this.currentCard = null;
          if (doFlip) {
            this.isFlipping = true;
            this.flipAngle = 0;
          }
        }
      }

      update(isGuideLeader: boolean) {
        this.actionTimer--;
        const prevY = this.y;

        if (isGuideLeader && state.mouseActiveTimer > 0 && this.onGround) {
          const dx = state.mouseX - this.x;
          if (Math.abs(dx) > 36) {
            this.action = 'run';
            this.facing = dx > 0 ? 1 : -1;
            this.vx = this.facing * 1.2;
          } else {
            this.action = 'guide';
            this.vx = 0;
            this.facing = state.mouseX >= this.x ? 1 : -1;
          }
        } else if (this.actionTimer <= 0 && this.onGround) {
          const rand = Math.random();
          if (this.currentCard && this.currentCard.hasData && rand < 0.48) {
            this.action = 'point';
            this.vx = 0;
            this.actionTimer = Math.floor(Math.random() * 160 + 110);
          } else if (this.currentCard && rand < 0.68) {
            this.action = 'sit';
            this.vx = 0;
            this.actionTimer = Math.floor(Math.random() * 150 + 100);
          } else if (rand < 0.88) {
            this.action = 'run';
            this.facing = Math.random() > 0.5 ? 1 : -1;
            this.vx = this.facing * (Math.random() * 0.7 + 0.4);
            this.actionTimer = Math.floor(Math.random() * 140 + 70);
          } else {
            this.action = 'run';
            this.jump(-6.6, Math.random() < 0.25);
            this.actionTimer = 100;
          }
        }

        if (this.currentCard && this.onGround) {
          const minX = this.currentCard.left + 12;
          const maxX = this.currentCard.right - 12;
          if (this.x <= minX) {
            this.x = minX;
            if (this.action === 'run') {
              if (Math.random() < 0.28) {
                this.vx = -1.5;
                this.jump(-6.4, false);
              } else {
                this.vx = Math.abs(this.vx) || 0.55;
                this.facing = 1;
              }
            }
          } else if (this.x >= maxX) {
            this.x = maxX;
            if (this.action === 'run') {
              if (Math.random() < 0.28) {
                this.vx = 1.5;
                this.jump(-6.4, false);
              } else {
                this.vx = -Math.abs(this.vx) || -0.55;
                this.facing = -1;
              }
            }
          }
        }

        this.x += this.vx;
        if (Math.abs(this.vx) > 0.05) this.facing = this.vx > 0 ? 1 : -1;

        if (this.x < 18) {
          this.x = 18;
          this.vx = Math.abs(this.vx) || 0.55;
          this.facing = 1;
        } else if (this.x > width - 18) {
          this.x = width - 18;
          this.vx = -Math.abs(this.vx) || -0.55;
          this.facing = -1;
        }

        if (!this.onGround && this.vy > 0) {
          const blockingCard = isInsideAnyCard(this.x, this.y, 6, 4, 0);
          if (blockingCard) {
            let nearestGutter = this.x;
            let minGutterDist = Infinity;
            for (const gx of verticalGutters) {
              const d = Math.abs(gx - this.x);
              if (d < minGutterDist) {
                minGutterDist = d;
                nearestGutter = gx;
              }
            }
            this.x += (nearestGutter - this.x) * 0.25;
            this.vx = 0;
          }
        }

        this.vy += state.gravity;
        this.y += this.vy;

        if (this.isFlipping) {
          this.flipAngle += this.facing * 0.18;
          if (Math.abs(this.flipAngle) >= Math.PI * 2) {
            this.flipAngle = 0;
            this.isFlipping = false;
          }
        }

        let landedCard: CardBox | null = null;
        if (this.vy >= 0) {
          for (const c of contentCards) {
            if (
              this.x >= c.left + 8 &&
              this.x <= c.right - 8 &&
              prevY <= c.top + 6 &&
              this.y >= c.top
            ) {
              this.y = c.top;
              this.vy = 0;
              landedCard = c;
              break;
            }
          }
        }

        if (landedCard) {
          this.onGround = true;
          this.isFlipping = false;
          this.currentCard = landedCard;
        } else if (this.y >= groundY) {
          this.y = groundY;
          this.vy = 0;
          this.onGround = true;
          this.isFlipping = false;
          this.currentCard = null;
        } else {
          this.onGround = false;
          this.currentCard = null;
        }

        this.runCycle += this.onGround && Math.abs(this.vx) > 0.1 ? Math.abs(this.vx) * 0.16 : 0.05;
      }

      draw(colors: ReturnType<typeof getColors>) {
        if (!ctx) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);

        if (this.isFlipping) {
          ctx.translate(0, -20);
          ctx.rotate(this.flipAngle);
          ctx.translate(0, 20);
        }

        const isHighlighted = this.action === 'point' || this.action === 'guide';
        ctx.strokeStyle = isHighlighted ? colors.inkBold : colors.ink;
        ctx.fillStyle = colors.headFill;

        if (this.action === 'sit' && this.onGround) {
          const hipY = -4;
          const shoulderY = -20;
          const headY = -28;

          drawSketchLine(0, hipY, -this.facing * 3, shoulderY, 1.9);
          drawSketchLine(-this.facing * 3, shoulderY, -this.facing * 8, 0, 1.5);
          drawSketchLine(-this.facing * 3, shoulderY, this.facing * 5, -10, 1.5);

          const swing1 = Math.sin(state.time * 0.08) * 2.5;
          const swing2 = Math.cos(state.time * 0.08) * 2.5;
          drawSketchLine(0, hipY, this.facing * 7, hipY + 1, 1.7);
          drawSketchLine(this.facing * 7, hipY + 1, this.facing * 8 + swing1, hipY + 9, 1.7);

          drawSketchLine(0, hipY, this.facing * 5, hipY + 2, 1.7);
          drawSketchLine(this.facing * 5, hipY + 2, this.facing * 6 + swing2, hipY + 10, 1.7);

          ctx.beginPath();
          ctx.arc(-this.facing * 2, headY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }

        const isMoving = Math.abs(this.vx) > 0.1 && this.onGround;
        const bounce = isMoving ? Math.abs(Math.sin(this.runCycle)) * 2 : 0;
        const hipY = -20 + bounce;
        const shoulderY = hipY - 15;
        const headY = shoulderY - 8;

        for (const side of [-1, 1]) {
          const phase = this.runCycle + (side === 1 ? 0 : Math.PI);
          const thighAngle = isMoving ? Math.sin(phase) * 0.6 : side * 0.14;
          const kneeX = Math.sin(thighAngle) * 10;
          const kneeY = hipY + Math.cos(thighAngle) * 10;
          const footX = kneeX + (isMoving ? Math.sin(phase - 0.5) * 5 : side * 2);
          const footY = isMoving ? Math.min(0, kneeY + 10) : 0;

          drawSketchLine(0, hipY, kneeX, kneeY, 1.7);
          drawSketchLine(kneeX, kneeY, footX, footY, 1.7);
          drawSketchLine(footX, footY, footX + this.facing * 3.5, footY, 1.5);
        }

        const leanX = this.action === 'point' ? this.facing * 4.5 : this.facing * 1.5;
        drawSketchLine(0, hipY, leanX, shoulderY, 2);

        if (this.action === 'point') {
          const pointX = leanX + this.facing * 16;
          const pointY = shoulderY + 15 + Math.sin(state.time * 0.16) * 2;
          drawSketchLine(leanX, shoulderY, pointX, pointY, 1.8);
          drawSketchLine(leanX, shoulderY, leanX - this.facing * 6, hipY - 3, 1.5);

          ctx.save();
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.3;
          const pulseR = 2.5 + ((state.time * 0.22) % 7);
          ctx.beginPath();
          ctx.arc(pointX + this.facing * 3, pointY + 3, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (this.action === 'guide') {
          const elbowX = leanX + this.facing * 7;
          const elbowY = shoulderY - 4;
          const handX = elbowX + this.facing * 5 + Math.sin(state.time * 0.28) * 4;
          const handY = elbowY - 9;
          drawSketchLine(leanX, shoulderY, elbowX, elbowY, 1.7);
          drawSketchLine(elbowX, elbowY, handX, handY, 1.7);
          drawSketchLine(leanX, shoulderY, leanX - this.facing * 7, shoulderY + 9, 1.5);
        } else {
          for (const side of [-1, 1]) {
            const armAngle = isMoving ? Math.sin(this.runCycle + (side === 1 ? Math.PI : 0)) * 0.65 : side * 0.2;
            const elbowX = leanX + Math.sin(armAngle) * 7;
            const elbowY = shoulderY + Math.cos(armAngle) * 7;
            const handX = elbowX + Math.sin(armAngle + 0.3) * 6;
            const handY = elbowY + Math.cos(armAngle + 0.3) * 6;
            drawSketchLine(leanX, shoulderY, elbowX, elbowY, 1.6);
            drawSketchLine(elbowX, elbowY, handX, handY, 1.6);
          }
        }

        ctx.beginPath();
        ctx.arc(leanX + this.facing * 1, headY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }

    // ==========================================
    // CÚ MÈO: CHỈ BAY CHẬM Ở DẢI TRÊN CÙNG GIAO DIỆN
    // ==========================================
    class Owl {
      x: number;
      y: number;
      facing: number;
      mode: 'perch' | 'glide';
      perchTimer: number;
      targetCard: CardBox | null;
      perchSide: 'left' | 'right';

      glideProgress: number;
      glideDuration: number;
      startX: number;
      startY: number;
      endX: number;
      endY: number;

      wingPhase: number;
      blinkTimer: number;
      headTilt: number;
      scale: number;

      constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
        this.facing = 1;
        this.mode = 'perch';
        this.perchTimer = 360;
        this.targetCard = null;
        this.perchSide = 'right';

        this.glideProgress = 0;
        this.glideDuration = 300;
        this.startX = x;
        this.startY = y;
        this.endX = x;
        this.endY = y;

        this.wingPhase = 0;
        this.blinkTimer = 140;
        this.headTilt = 0;
        this.scale = 0.85;
      }

      // Chỉ lấy các thẻ nằm ở hàng trên cùng của giao diện (top < 220px)
      getTopRowCards(): CardBox[] {
        if (contentCards.length === 0) return [];
        const minTop = Math.min(...contentCards.map((c) => c.top));
        return contentCards.filter((c) => Math.abs(c.top - minTop) < 35);
      }

      startSlowGlideTo(card: CardBox, side: 'left' | 'right') {
        this.targetCard = card;
        this.perchSide = side;
        this.startX = this.x;
        this.startY = this.y;
        this.endX = side === 'right' ? card.right - 16 : card.left + 16;
        this.endY = card.top - 12;

        const dist = Math.hypot(this.endX - this.startX, this.endY - this.startY);
        // Bay rất chậm rãi (~0.65 px/frame), tối thiểu 220 frames (~3.7 giây)
        this.glideDuration = Math.max(220, Math.min(550, Math.round(dist / 0.65)));
        this.glideProgress = 0;
        this.mode = 'glide';
        this.headTilt = 0;
      }

      update() {
        // Nhịp vỗ cánh chậm rãi, điềm tĩnh
        this.wingPhase += 0.065;
        this.blinkTimer--;
        if (this.blinkTimer < -10) this.blinkTimer = Math.floor(Math.random() * 200 + 120);

        if (this.mode === 'perch') {
          this.perchTimer--;

          if (this.perchTimer % 95 === 0) {
            this.headTilt = (Math.random() - 0.5) * 0.2;
            this.facing = Math.random() > 0.5 ? 1 : -1;
          }

          if (this.targetCard) {
            const updated = contentCards.find((c) => c.id === this.targetCard?.id);
            if (updated) {
              this.x = this.perchSide === 'right' ? updated.right - 16 : updated.left + 16;
              this.y = updated.top - 12;
            }
          }

          // Hết thời gian đậu yên -> bay chậm sang thẻ khác ở hàng trên cùng
          if (this.perchTimer <= 0) {
            const topCards = this.getTopRowCards();
            if (topCards.length > 0) {
              const otherTopCards = topCards.filter((c) => c.id !== this.targetCard?.id);
              const pool = otherTopCards.length > 0 ? otherTopCards : topCards;
              const nextCard = pool[Math.floor(Math.random() * pool.length)];
              const nextSide = Math.random() > 0.5 ? 'right' : 'left';
              this.startSlowGlideTo(nextCard, nextSide);
            }
          }
          return;
        }

        // Chế độ lượn ngang chậm ở dải trên cùng (giữa topbar 64px và hàng thẻ đầu tiên)
        this.glideProgress++;
        const rawT = Math.min(1, this.glideProgress / this.glideDuration);
        // Ease-in-out sine mượt mà
        const t = -(Math.cos(Math.PI * rawT) - 1) / 2;

        if (this.targetCard) {
          const updated = contentCards.find((c) => c.id === this.targetCard?.id);
          if (updated) {
            this.endX = this.perchSide === 'right' ? updated.right - 16 : updated.left + 16;
            this.endY = updated.top - 12;
          }
        }

        const prevX = this.x;
        this.x = this.startX + (this.endX - this.startX) * t;
        // Nhấc nhẹ lên khoảng trống phía trên hàng thẻ đầu tiên (cao hơn điểm đậu ~18px)
        const arcLift = Math.sin(Math.PI * rawT) * 18;
        this.y = Math.max(76, this.startY + (this.endY - this.startY) * t - arcLift);

        if (Math.abs(this.x - prevX) > 0.02) {
          this.facing = this.x > prevX ? 1 : -1;
        }

        // Lông vũ rơi thưa thớt
        if (Math.random() < 0.005 && !isInsideAnyCard(this.x, this.y + 10)) {
          feathers.push({
            x: this.x,
            y: this.y + 6,
            vx: (Math.random() - 0.5) * 0.25,
            vy: Math.random() * 0.25 + 0.15,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 0.02,
            life: 120,
            isDark: Math.random() > 0.45,
          });
        }

        if (rawT >= 1) {
          this.x = this.endX;
          this.y = this.endY;
          this.mode = 'perch';
          this.perchTimer = Math.floor(Math.random() * 320 + 360); // Đậu yên 6–11 giây
        }
      }

      draw(colors: ReturnType<typeof getColors>) {
        if (!ctx) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);
        ctx.globalAlpha = 0.9;

        // Cánh vỗ chậm, sải rộng mềm mại
        if (this.mode === 'glide') {
          const flap = Math.sin(this.wingPhase) * 11;
          ctx.fillStyle = colors.owlDark;
          ctx.strokeStyle = colors.owlLight;
          ctx.lineWidth = 1;

          ctx.beginPath();
          ctx.moveTo(-6, -2);
          ctx.quadraticCurveTo(-23, -11 + flap, -28, 2 + flap * 0.6);
          ctx.quadraticCurveTo(-16, 6, -6, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(6, -2);
          ctx.quadraticCurveTo(23, -11 + flap, 28, 2 + flap * 0.6);
          ctx.quadraticCurveTo(16, 6, 6, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = colors.owlDark;
          ctx.beginPath();
          ctx.ellipse(-9, 2, 3.2, 9.5, 0.15, 0, Math.PI * 2);
          ctx.ellipse(9, 2, 3.2, 9.5, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Đuôi
        ctx.fillStyle = colors.owlDark;
        ctx.beginPath();
        ctx.moveTo(-4, 11);
        ctx.lineTo(0, 17);
        ctx.lineTo(4, 11);
        ctx.closePath();
        ctx.fill();

        // Thân
        ctx.fillStyle = colors.owlDark;
        ctx.beginPath();
        ctx.ellipse(0, 1, 11, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bụng trắng
        ctx.fillStyle = colors.owlLight;
        ctx.beginPath();
        ctx.ellipse(0, 4, 7, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = colors.owlDark;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(-2.2, 3, 1.4, 0, Math.PI);
        ctx.arc(2.2, 3, 1.4, 0, Math.PI);
        ctx.arc(0, 6, 1.4, 0, Math.PI);
        ctx.stroke();

        // Đầu
        ctx.save();
        ctx.translate(0, -6);
        ctx.rotate(this.headTilt);

        ctx.fillStyle = colors.owlDark;
        ctx.beginPath();
        ctx.moveTo(-8.5, -4);
        ctx.lineTo(-11, -12);
        ctx.lineTo(-3.5, -6.5);
        ctx.moveTo(8.5, -4);
        ctx.lineTo(11, -12);
        ctx.lineTo(3.5, -6.5);
        ctx.fill();

        const eyeOffsetX = this.facing * 1.3;
        ctx.fillStyle = colors.owlLight;
        ctx.beginPath();
        ctx.arc(-4 + eyeOffsetX, -1, 4.5, 0, Math.PI * 2);
        ctx.arc(4 + eyeOffsetX, -1, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (this.blinkTimer > 0) {
          ctx.fillStyle = colors.owlDark;
          ctx.beginPath();
          ctx.arc(-4 + eyeOffsetX * 1.3, -1, 2.2, 0, Math.PI * 2);
          ctx.arc(4 + eyeOffsetX * 1.3, -1, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = colors.owlLight;
          ctx.beginPath();
          ctx.arc(-4.6 + eyeOffsetX * 1.3, -1.7, 0.75, 0, Math.PI * 2);
          ctx.arc(3.4 + eyeOffsetX * 1.3, -1.7, 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = colors.owlDark;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-7 + eyeOffsetX, -1);
          ctx.lineTo(-1 + eyeOffsetX, -1);
          ctx.moveTo(1 + eyeOffsetX, -1);
          ctx.lineTo(7 + eyeOffsetX, -1);
          ctx.stroke();
        }

        ctx.fillStyle = colors.owlBeak;
        ctx.beginPath();
        ctx.moveTo(-1.6 + eyeOffsetX, 2);
        ctx.lineTo(1.6 + eyeOffsetX, 2);
        ctx.lineTo(eyeOffsetX, 5.2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        if (this.mode === 'perch') {
          ctx.strokeStyle = colors.owlBeak;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-3.5, 12.5);
          ctx.lineTo(-3.5, 14.5);
          ctx.moveTo(3.5, 12.5);
          ctx.lineTo(3.5, 14.5);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    function placeActorsOnEdges() {
      stickFigures.forEach((sf) => {
        const colCards = contentCards.filter((c) => c.col === sf.preferredCol);
        const pool = colCards.length > 0 ? colCards : contentCards;
        if (pool.length > 0) {
          const card = pool[Math.floor(Math.random() * pool.length)];
          sf.x = card.left + card.width * (0.25 + Math.random() * 0.5);
          sf.y = card.top;
          sf.currentCard = card;
          sf.onGround = true;
          sf.vy = 0;
        }
      });

      if (owl && !owl.targetCard) {
        const topCards = owl.getTopRowCards();
        if (topCards.length > 0) {
          const firstCard = topCards[Math.floor(Math.random() * topCards.length)];
          owl.targetCard = firstCard;
          owl.perchSide = 'right';
          owl.x = firstCard.right - 16;
          owl.y = firstCard.top - 12;
          owl.mode = 'perch';
          owl.perchTimer = 360;
        }
      }
    }

    function initWorld() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      groundY = height - 8;

      scanLayoutGeometry();

      if (stickFigures.length === 0) {
        for (let col = 0; col < 3; col++) {
          stickFigures.push(new StickFigure((col + 0.5) * (width / 3), 85, col));
        }
        placeActorsOnEdges();
      }

      if (!owl) {
        owl = new Owl(width * 0.75, 82);
        placeActorsOnEdges();
      }
    }

    function handleMouseMove(e: MouseEvent) {
      state.mouseX = e.clientX;
      state.mouseY = e.clientY;
      state.mouseActiveTimer = 180;
    }

    function animate() {
      animationFrameId = requestAnimationFrame(animate);
      if (!ctx) return;

      const colors = getColors();
      state.time++;
      if (state.mouseActiveTimer > 0) state.mouseActiveTimer--;

      if (state.time % 25 === 0) {
        scanLayoutGeometry();
      }

      let guideLeaderIdx = -1;
      if (state.mouseActiveTimer > 0) {
        let minDist = 240;
        stickFigures.forEach((sf, idx) => {
          const d = Math.hypot(sf.x - state.mouseX, sf.y - state.mouseY);
          if (d < minDist) {
            minDist = d;
            guideLeaderIdx = idx;
          }
        });
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.x += f.vx + Math.sin(state.time * 0.05 + i) * 0.25;
        f.y += f.vy;
        f.rot += f.vrot;
        f.life--;
        if (f.life <= 0 || isInsideAnyCard(f.x, f.y, 4, 2, 4)) {
          feathers.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.globalAlpha = (f.life / 120) * 0.65;
        ctx.fillStyle = f.isDark ? colors.owlDark : colors.owlLight;
        ctx.strokeStyle = colors.owlDark;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      stickFigures.forEach((sf, idx) => {
        sf.update(idx === guideLeaderIdx);
        sf.draw(colors);
      });

      if (owl) {
        owl.update();
        owl.draw(colors);
      }
    }

    window.addEventListener('resize', initWorld);
    window.addEventListener('mousemove', handleMouseMove);
    const rescan1 = setTimeout(() => {
      scanLayoutGeometry();
      placeActorsOnEdges();
    }, 300);
    const rescan2 = setTimeout(() => {
      scanLayoutGeometry();
      placeActorsOnEdges();
    }, 900);

    initWorld();
    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      clearTimeout(rescan1);
      clearTimeout(rescan2);
      window.removeEventListener('resize', initWorld);
      window.removeEventListener('mousemove', handleMouseMove);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 25,
      }}
    />
  );
}