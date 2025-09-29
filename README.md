# 🛒 GestorPro - Sistema de Gestión de Productos

Un sistema completo de comercio electrónico construido con Firebase, Vue.js y Tailwind CSS.

## 🚀 Características Principales

### ✅ **Funcionalidades Implementadas**
- **Catálogo de Productos**: Vista pública con búsqueda y filtros
- **Carrito de Compras**: Gestión completa de productos
- **Panel de Administración**: CRUD de productos y pedidos
- **Sistema de Pedidos**: Proceso completo de checkout
- **Notificaciones por Email**: Automáticas para nuevos pedidos
- **Importación Masiva**: Excel para productos
- **Responsive Design**: Optimizado para móviles y desktop

### 🔧 **Mejoras Implementadas**
- **🔐 Autenticación**: Sistema de login para administradores
- **🛡️ Validación**: Validación robusta de datos
- **📊 Analytics**: Tracking de eventos y métricas
- **⚡ PWA**: Progressive Web App con Service Worker
- **📧 Emails Mejorados**: Templates HTML profesionales
- **🔄 Cloud Functions**: Procesamiento robusto de pedidos
- **📱 Offline Support**: Funcionalidad sin conexión

## 🏗️ Arquitectura del Proyecto

```
MiTienda/
├── 📄 index.html              # Vista del cliente
├── 📄 admin.html              # Panel de administración
├── 📄 login.html              # Página de login
├── 📄 manifest.json           # Configuración PWA
├── 📄 sw.js                   # Service Worker
├── 📁 utils/
│   ├── validation.js          # Validaciones y manejo de errores
│   └── analytics.js           # Sistema de analytics
├── 📁 functions/
│   ├── index.js               # Cloud Functions
│   └── package.json           # Dependencias
└── 📁 icons/                  # Iconos PWA (crear)
```

## 🚀 Instalación y Configuración

### 1. **Prerrequisitos**
- Node.js 18+ 
- Firebase CLI
- Cuenta de Firebase
- Cuenta de Gmail para emails

### 2. **Configuración de Firebase**

```bash
# Instalar Firebase CLI
npm install -g firebase-tools

# Login a Firebase
firebase login

# Inicializar proyecto
firebase init

# Seleccionar:
# - Firestore
# - Functions
# - Hosting (opcional)
```

### 3. **Configuración de Variables de Entorno**

```bash
# Configurar email de Gmail
firebase functions:config:set gmail.email="tu-email@gmail.com"
firebase functions:config:set gmail.password="tu-contraseña-de-app"

# Configurar email de administrador
firebase functions:config:set admin.email="admin@tuempresa.com"
```

### 4. **Instalación de Dependencias**

```bash
# Dependencias principales
npm install

# Dependencias de Cloud Functions
cd functions
npm install
```

### 5. **Despliegue**

```bash
# Desplegar Cloud Functions
firebase deploy --only functions

# Desplegar hosting (si configurado)
firebase deploy --only hosting
```

## 🔐 Configuración de Autenticación

### 1. **Crear Usuario Administrador**

```javascript
// En Firebase Console > Authentication
// Crear usuario con email y contraseña
// Luego en Firestore crear documento:

{
  "users": {
    "USER_ID": {
      "email": "admin@tuempresa.com",
      "role": "admin",
      "name": "Administrador",
      "createdAt": "timestamp"
    }
  }
}
```

### 2. **Reglas de Seguridad Firestore**

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Permitir lectura pública de productos
    match /artifacts/{appId}/public/data/products/{productId} {
      allow read: if true;
      allow write: if request.auth != null && 
        exists(/databases/$(database)/documents/users/$(request.auth.uid)) &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Pedidos solo para admins
    match /artifacts/{appId}/public/data/orders/{orderId} {
      allow read, write: if request.auth != null && 
        exists(/databases/$(database)/documents/users/$(request.auth.uid)) &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Analytics solo para admins
    match /analytics/{document=**} {
      allow read, write: if request.auth != null && 
        exists(/databases/$(database)/documents/users/$(request.auth.uid)) &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
  }
}
```

## 📊 Uso del Sistema

### **Vista del Cliente** (`index.html`)
1. Navegar a la URL principal
2. Buscar productos por nombre o descripción
3. Filtrar por marca
4. Añadir productos al carrito
5. Completar checkout con datos del cliente

### **Panel de Administración** (`admin.html`)
1. Acceder a `/login.html`
2. Iniciar sesión con credenciales de admin
3. Gestionar productos (crear, editar, eliminar)
4. Ver pedidos recibidos
5. Importar productos desde Excel
6. Actualización masiva de precios

## 🔧 Funcionalidades Avanzadas

### **Sistema de Analytics**
- Tracking automático de eventos
- Métricas de productos más vendidos
- Reportes de inventario
- Alertas de stock bajo

### **Cloud Functions**
- `procesarNuevoPedido`: Procesa pedidos automáticamente
- `enviarRecordatorioStockBajo`: Notificaciones diarias
- `limpiarDatosAntiguos`: Mantenimiento automático

### **PWA Features**
- Instalación en dispositivos móviles
- Funcionalidad offline
- Notificaciones push
- Caching inteligente

## 📈 Métricas y Reportes

### **Dashboard Principal**
- Total de productos
- Pedidos recibidos
- Valor del inventario
- Productos con bajo stock

### **Reportes Disponibles**
- Productos más vendidos
- Ingresos por período
- Alertas de inventario
- Exportación de datos

## 🛠️ Personalización

### **Cambiar Configuración de Email**
Editar en `functions/index.js`:
```javascript
const mailOptions = {
    from: `Tu Empresa <${functions.config().gmail.email}>`,
    to: "tu-email@empresa.com",
    // ...
};
```

### **Personalizar Colores**
Modificar en `index.html` y `admin.html`:
```css
/* Cambiar colores principales */
.text-indigo-600 { color: #tu-color; }
.bg-indigo-600 { background-color: #tu-color; }
```

### **Añadir Nuevos Campos**
1. Modificar estructura de datos en Firestore
2. Actualizar formularios en HTML
3. Ajustar validaciones en `utils/validation.js`

## 🔍 Troubleshooting

### **Problemas Comunes**

#### **Emails no se envían**
- Verificar configuración de Gmail
- Usar contraseña de aplicación, no contraseña normal
- Revisar logs en Firebase Console

#### **Error de permisos**
- Verificar reglas de Firestore
- Comprobar rol de usuario en Firestore
- Revisar configuración de autenticación

#### **PWA no funciona**
- Verificar manifest.json
- Comprobar Service Worker
- Revisar HTTPS (requerido para PWA)

### **Logs y Debugging**
```bash
# Ver logs de Cloud Functions
firebase functions:log

# Debug local
firebase emulators:start
```

## 📱 Optimización para Producción

### **Performance**
- ✅ Lazy loading de imágenes
- ✅ Minificación de CSS/JS
- ✅ Caching con Service Worker
- ✅ CDN para recursos externos

### **SEO**
- ✅ Meta tags optimizados
- ✅ URLs amigables
- ✅ Sitemap (implementar)
- ✅ Schema markup (implementar)

### **Seguridad**
- ✅ Validación de datos
- ✅ Autenticación robusta
- ✅ Reglas de Firestore
- ✅ HTTPS obligatorio

## 🚀 Próximas Mejoras

### **Funcionalidades Planificadas**
- [ ] Sistema de cupones y descuentos
- [ ] Múltiples métodos de pago
- [ ] Sistema de reseñas
- [ ] Chat en vivo
- [ ] Integración con redes sociales
- [ ] App móvil nativa

### **Optimizaciones Técnicas**
- [ ] Base de datos optimizada
- [ ] CDN para imágenes
- [ ] Compresión de datos
- [ ] Monitoreo avanzado

## 📞 Soporte

Para soporte técnico o consultas:
- 📧 Email: soporte@tuempresa.com
- 📱 WhatsApp: +52 123 456 7890
- 🌐 Web: https://tuempresa.com/soporte

## 📄 Licencia

Este proyecto está bajo la licencia MIT. Ver archivo `LICENSE` para más detalles.

---

**Desarrollado con ❤️ para optimizar tu negocio** 