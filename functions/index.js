const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

admin.initializeApp();

// Configuración de email
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: functions.config().gmail.email,
        pass: functions.config().gmail.password,
    },
});

// Función para validar datos del pedido
const validateOrder = (orderData) => {
    const errors = [];
    
    if (!orderData.customerName || orderData.customerName.trim().length < 2) {
        errors.push('Nombre del cliente es requerido');
    }
    
    if (!orderData.customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orderData.customerEmail)) {
        errors.push('Email del cliente es inválido');
    }
    
    if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
        errors.push('El pedido debe contener al menos un producto');
    }
    
    if (!orderData.total || orderData.total <= 0) {
        errors.push('Total del pedido es inválido');
    }
    
    if (errors.length > 0) {
        throw new Error(`Validación fallida: ${errors.join(', ')}`);
    }
    
    return true;
};

// Función para generar número correlativo
const generateCorrelativeNumber = async (appId) => {
    const counterRef = admin.firestore().doc(`artifacts/${appId}/public/data/counters/orders`);
    
    try {
        const result = await admin.firestore().runTransaction(async (transaction) => {
            const counterDoc = await transaction.get(counterRef);
            
            if (!counterDoc.exists) {
                transaction.set(counterRef, { current: 1 });
                return 1;
            }
            
            const newValue = counterDoc.data().current + 1;
            transaction.update(counterRef, { current: newValue });
            return newValue;
        });
        
        return `ORD-${String(result).padStart(6, '0')}`;
    } catch (error) {
        console.error('Error generando número correlativo:', error);
        // Fallback: usar timestamp
        return `ORD-${Date.now()}`;
    }
};

// Función para verificar stock disponible
const checkStockAvailability = async (appId, items) => {
    const db = admin.firestore();
    const errors = [];
    
    for (const item of items) {
        try {
            const productRef = db.doc(`artifacts/${appId}/public/data/products/${item.productId}`);
            const productDoc = await productRef.get();
            
            if (!productDoc.exists) {
                errors.push(`Producto ${item.name} no encontrado`);
                continue;
            }
            
            const productData = productDoc.data();
            if (productData.stock < item.quantity) {
                errors.push(`Stock insuficiente para ${item.name}. Disponible: ${productData.stock}, Solicitado: ${item.quantity}`);
            }
        } catch (error) {
            console.error(`Error verificando stock para ${item.name}:`, error);
            errors.push(`Error verificando stock para ${item.name}`);
    const productRefs = items.map(item => db.doc(`artifacts/${appId}/public/data/products/${item.productId}`));
    const productDocs = await db.getAll(...productRefs);

    const stockErrors = [];

    productDocs.forEach((productDoc, index) => {
        const item = items[index];
        if (!productDoc.exists) {
            stockErrors.push(`Producto ${item.name} (ID: ${item.productId}) no encontrado`);
            return;
        }

        const productData = productDoc.data();
        if (productData.stock < item.quantity) {
            stockErrors.push(`Stock insuficiente para ${item.name}. Disponible: ${productData.stock}, Solicitado: ${item.quantity}`);
        }
    });

    if (stockErrors.length > 0) {
        throw new Error(`Problemas de stock: ${stockErrors.join(', ')}`);
    }
    
    if (errors.length > 0) {
        throw new Error(`Problemas de stock: ${errors.join(', ')}`);
    }
    

    return true;
};

// Función para actualizar stock después de la compra
const updateStockAfterPurchase = async (appId, items) => {
    const db = admin.firestore();
    const batch = db.batch();
    
    for (const item of items) {
        const productRef = db.doc(`artifacts/${appId}/public/data/products/${item.productId}`);
        batch.update(productRef, {
            stock: admin.firestore.FieldValue.increment(-item.quantity)
        });
    }
    
    try {
        await batch.commit();
        console.log('Stock actualizado correctamente');
    } catch (error) {
        console.error('Error actualizando stock:', error);
        throw new Error('Error actualizando inventario');
    }
};

// Función principal para procesar nuevos pedidos
exports.procesarNuevoPedido = functions.firestore
    .document("artifacts/{appId}/public/data/orders/{orderId}")
    .onCreate(async (snap, context) => {
        const nuevoPedido = snap.data();
        const { appId } = context.params;
        
        try {
            // Validar datos del pedido
            validateOrder(nuevoPedido);
            
            // Verificar stock disponible
            await checkStockAvailability(appId, nuevoPedido.items);
            
            // Generar número correlativo si no existe
            if (!nuevoPedido.correlativeNumber) {
                const correlativeNumber = await generateCorrelativeNumber(appId);
                await snap.ref.update({ correlativeNumber });
                nuevoPedido.correlativeNumber = correlativeNumber;
            }
            
            // Actualizar stock
            await updateStockAfterPurchase(appId, nuevoPedido.items);
            
            // Enviar email de notificación
            await enviarEmailNuevoPedido(nuevoPedido);
            
            // Enviar email de confirmación al cliente
            await enviarEmailConfirmacionCliente(nuevoPedido);
            
            console.log(`Pedido ${nuevoPedido.correlativeNumber} procesado exitosamente`);
            
        } catch (error) {
            console.error(`Error procesando pedido ${nuevoPedido.correlativeNumber || 'N/A'}:`, error);
            
            // Marcar pedido como con error
            await snap.ref.update({
                status: 'error',
                errorMessage: error.message,
                processedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            
            // Enviar email de error al administrador
            await enviarEmailError(nuevoPedido, error);
        }
        
        return null;
    });

// Función para enviar email de nuevo pedido al administrador
const enviarEmailNuevoPedido = async (pedido) => {
    const nombreCliente = pedido.customerName;
    const emailCliente = pedido.customerEmail;
    const total = pedido.total.toFixed(2);
    const correlativeNumber = pedido.correlativeNumber;
    
    let itemsTexto = "";
    pedido.items.forEach(item => {
        itemsTexto += `<li>${item.name} (x${item.quantity}) - $${item.price.toFixed(2)}</li>`;
    });

    const asunto = `🛒 Nuevo Pedido Recibido - ${correlativeNumber}`;
    const cuerpoHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #2563eb;">¡Nuevo Pedido Recibido!</h1>
            <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h2 style="color: #1e293b; margin-top: 0;">Pedido #${correlativeNumber}</h2>
                <p><strong>Cliente:</strong> ${nombreCliente}</p>
                <p><strong>Email:</strong> ${emailCliente}</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleString('es-MX')}</p>
                <p><strong>Total:</strong> $${total}</p>
            </div>
            
            <h3 style="color: #374151;">Productos:</h3>
            <ul style="background-color: #f9fafb; padding: 15px; border-radius: 6px;">
                ${itemsTexto}
            </ul>
            
            <div style="margin-top: 30px; padding: 15px; background-color: #dbeafe; border-radius: 6px;">
                <p style="margin: 0; color: #1e40af;">
                    <strong>Acción requerida:</strong> Revisar y procesar este pedido.
                </p>
            </div>
        </div>
    `;

    const mailOptions = {
        from: `GestorPro <${functions.config().gmail.email}>`,
        to: functions.config().admin.email || "acharteb@gmail.com",
        subject: asunto,
        html: cuerpoHtml,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log("Email de notificación enviado exitosamente");
    } catch (error) {
        console.error("Error enviando email de notificación:", error);
        throw error;
    }
};

// Función para enviar email de confirmación al cliente
const enviarEmailConfirmacionCliente = async (pedido) => {
    const nombreCliente = pedido.customerName;
    const emailCliente = pedido.customerEmail;
    const total = pedido.total.toFixed(2);
    const correlativeNumber = pedido.correlativeNumber;
    
    let itemsTexto = "";
    pedido.items.forEach(item => {
        itemsTexto += `<li>${item.name} (x${item.quantity}) - $${item.price.toFixed(2)}</li>`;
    });

    const asunto = `✅ Confirmación de Pedido - ${correlativeNumber}`;
    const cuerpoHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #059669;">¡Gracias por tu pedido!</h1>
            <p>Hola ${nombreCliente},</p>
            <p>Hemos recibido tu pedido y lo estamos procesando.</p>
            
            <div style="background-color: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h2 style="color: #166534; margin-top: 0;">Resumen del Pedido #${correlativeNumber}</h2>
                <p><strong>Total:</strong> $${total}</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleString('es-MX')}</p>
            </div>
            
            <h3 style="color: #374151;">Productos:</h3>
            <ul style="background-color: #f9fafb; padding: 15px; border-radius: 6px;">
                ${itemsTexto}
            </ul>
            
            <div style="margin-top: 30px; padding: 15px; background-color: #fef3c7; border-radius: 6px;">
                <p style="margin: 0; color: #92400e;">
                    <strong>Próximos pasos:</strong> Te contactaremos pronto para coordinar la entrega.
                </p>
            </div>
            
            <p style="margin-top: 30px; color: #6b7280;">
                Si tienes alguna pregunta, no dudes en contactarnos.
            </p>
        </div>
    `;

    const mailOptions = {
        from: `GestorPro <${functions.config().gmail.email}>`,
        to: emailCliente,
        subject: asunto,
        html: cuerpoHtml,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log("Email de confirmación enviado al cliente");
    } catch (error) {
        console.error("Error enviando email de confirmación:", error);
        // No lanzar error aquí para no afectar el procesamiento del pedido
    }
};

// Función para enviar email de error
const enviarEmailError = async (pedido, error) => {
    const asunto = `❌ Error Procesando Pedido - ${pedido.correlativeNumber || 'N/A'}`;
    const cuerpoHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #dc2626;">Error Procesando Pedido</h1>
            <div style="background-color: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h2 style="color: #991b1b; margin-top: 0;">Pedido #${pedido.correlativeNumber || 'N/A'}</h2>
                <p><strong>Cliente:</strong> ${pedido.customerName}</p>
                <p><strong>Email:</strong> ${pedido.customerEmail}</p>
                <p><strong>Error:</strong> ${error.message}</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleString('es-MX')}</p>
            </div>
            
            <div style="margin-top: 30px; padding: 15px; background-color: #fef3c7; border-radius: 6px;">
                <p style="margin: 0; color: #92400e;">
                    <strong>Acción requerida:</strong> Revisar manualmente este pedido.
                </p>
            </div>
        </div>
    `;

    const mailOptions = {
        from: `GestorPro <${functions.config().gmail.email}>`,
        to: functions.config().admin.email || "acharteb@gmail.com",
        subject: asunto,
        html: cuerpoHtml,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log("Email de error enviado");
    } catch (emailError) {
        console.error("Error enviando email de error:", emailError);
    }
};

// Función para enviar recordatorio de stock bajo
exports.enviarRecordatorioStockBajo = functions.pubsub
    .schedule('every 24 hours')
    .onRun(async (context) => {
        const db = admin.firestore();
        
        try {
            // Obtener todos los productos con stock bajo
            const productsSnapshot = await db.collectionGroup('products')
                .where('stock', '<=', 5)
                .get();
            
            if (productsSnapshot.empty) {
                console.log('No hay productos con stock bajo');
                return null;
            }
            
            const lowStockProducts = productsSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            // Enviar email de recordatorio
            const asunto = `⚠️ Productos con Stock Bajo - ${lowStockProducts.length} productos`;
            let itemsTexto = "";
            lowStockProducts.forEach(product => {
                itemsTexto += `<li>${product.name} (SKU: ${product.sku}) - Stock: ${product.stock}</li>`;
            });
            
            const cuerpoHtml = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h1 style="color: #d97706;">Productos con Stock Bajo</h1>
                    <p>Los siguientes productos tienen stock bajo y requieren atención:</p>
                    
                    <ul style="background-color: #fef3c7; padding: 15px; border-radius: 6px;">
                        ${itemsTexto}
                    </ul>
                    
                    <div style="margin-top: 30px; padding: 15px; background-color: #fef3c7; border-radius: 6px;">
                        <p style="margin: 0; color: #92400e;">
                            <strong>Recomendación:</strong> Revisar y reabastecer estos productos.
                        </p>
                    </div>
                </div>
            `;
            
            const mailOptions = {
                from: `GestorPro <${functions.config().gmail.email}>`,
                to: functions.config().admin.email || "acharteb@gmail.com",
                subject: asunto,
                html: cuerpoHtml,
            };
            
            await transporter.sendMail(mailOptions);
            console.log(`Recordatorio de stock bajo enviado para ${lowStockProducts.length} productos`);
            
        } catch (error) {
            console.error('Error enviando recordatorio de stock bajo:', error);
        }
        
        return null;
    });

// Función para limpiar datos antiguos (opcional)
exports.limpiarDatosAntiguos = functions.pubsub
    .schedule('every 7 days')
    .onRun(async (context) => {
        const db = admin.firestore();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        try {
            // Limpiar analytics antiguos (más de 30 días)
            const analyticsSnapshot = await db.collectionGroup('analytics')
                .where('timestamp', '<', thirtyDaysAgo)
                .limit(1000)
                .get();
            
            const batch = db.batch();
            analyticsSnapshot.docs.forEach(doc => {
                batch.delete(doc.ref);
            });
            
            await batch.commit();
            console.log(`Limpiados ${analyticsSnapshot.docs.length} registros de analytics antiguos`);
            
        } catch (error) {
            console.error('Error limpiando datos antiguos:', error);
        }
        
        return null;
    });