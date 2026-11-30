const fs = require('fs');
const path = require('path');

const stylesPath = path.join(__dirname, '..', 'frontend', 'styles.css');
let css = fs.readFileSync(stylesPath, 'utf8');

const nuevoCssServicios = `
/* ==========================================
   DISEÑO PROFESIONAL DE SERVICIOS
   ========================================== */
.servicios-grid,
.grid-servicios {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 30px;
    align-items: stretch;
}

.servicio-card-link {
    display: flex;
    text-decoration: none;
    height: 100%;
}

.servicio-card,
.card-servicio {
    background: #ffffff;
    border-radius: 16px;
    padding: 32px 26px;
    border: 1px solid #eef2f0;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.04);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    transition: all 0.35s cubic-bezier(0.165, 0.84, 0.44, 1);
    position: relative;
    overflow: hidden;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
}

.servicio-card::before,
.card-servicio::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 4px;
    background: linear-gradient(90deg, var(--secondary-color), var(--accent-color));
    opacity: 0;
    transition: opacity 0.3s ease;
}

.servicio-card:hover,
.card-servicio:hover {
    transform: translateY(-8px);
    box-shadow: var(--hover-shadow);
    border-color: transparent;
}

.servicio-card:hover::before,
.card-servicio:hover::before {
    opacity: 1;
}

.icono-servicio,
.icono-contenedor {
    width: 65px;
    height: 65px;
    background-color: #e8f5e9;
    color: var(--secondary-color);
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    margin-bottom: 20px;
    transition: all 0.3s ease;
    flex-shrink: 0;
}

.servicio-card:hover .icono-servicio,
.card-servicio:hover .icono-contenedor {
    background-color: var(--secondary-color);
    color: #ffffff;
    transform: scale(1.05);
}

.servicio-card h3,
.card-servicio h3 {
    font-size: 20px;
    font-weight: 600;
    color: var(--primary-color);
    margin: 0 0 12px 0;
    min-height: 48px;
    display: flex;
    align-items: center;
}

.servicio-card p,
.card-servicio p {
    font-size: 14px;
    color: #555555;
    line-height: 1.6;
    margin: 0 0 20px 0;
    flex-grow: 1;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
}
`;

// Reemplazar la sección de servicios profesional
const regex = /\/\*\s*={10,}\s*DISE[\s\S]*?CAT/i;
const reemplazo = nuevoCssServicios.trim() + "\n\n/* ==========================================\n   CAT";
css = css.replace(regex, reemplazo);

fs.writeFileSync(stylesPath, css, 'utf8');
console.log('styles.css actualizado con éxito para altura uniforme.');
