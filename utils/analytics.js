// Sistema de Analytics y Métricas

import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

class Analytics {
    constructor(db) {
        this.db = db;
        this.sessionId = this.generateSessionId();
        this.userAgent = navigator.userAgent;
        this.screenResolution = `${screen.width}x${screen.height}`;
        this.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Trackear vista de página
    async trackPageView(pageName, additionalData = {}) {
        try {
            await addDoc(collection(this.db, 'analytics/pageViews'), {
                pageName,
                sessionId: this.sessionId,
                userAgent: this.userAgent,
                screenResolution: this.screenResolution,
                timezone: this.timezone,
                timestamp: serverTimestamp(),
                url: window.location.href,
                referrer: document.referrer,
                ...additionalData
            });
        } catch (error) {
            console.error('Error tracking page view:', error);
        }
    }

    // Trackear eventos de usuario
    async trackEvent(eventName, eventData = {}) {
        try {
            await addDoc(collection(this.db, 'analytics/events'), {
                eventName,
                eventData,
                sessionId: this.sessionId,
                userAgent: this.userAgent,
                screenResolution: this.screenResolution,
                timezone: this.timezone,
                timestamp: serverTimestamp(),
                url: window.location.href,
                ...eventData
            });
        } catch (error) {
            console.error('Error tracking event:', error);
        }
    }

    // Trackear búsquedas
    async trackSearch(query, resultsCount, filters = {}) {
        await this.trackEvent('search', {
            query,
            resultsCount,
            filters,
            searchType: 'product_search'
        });
    }

    // Trackear productos vistos
    async trackProductView(productId, productName, category = null) {
        await this.trackEvent('product_view', {
            productId,
            productName,
            category,
            eventType: 'product_interaction'
        });
    }

    // Trackear productos añadidos al carrito
    async trackAddToCart(productId, productName, quantity, price) {
        await this.trackEvent('add_to_cart', {
            productId,
            productName,
            quantity,
            price,
            totalValue: quantity * price,
            eventType: 'conversion'
        });
    }

    // Trackear inicio de checkout
    async trackBeginCheckout(cartItems, totalValue) {
        await this.trackEvent('begin_checkout', {
            cartItems,
            totalValue,
            itemCount: cartItems.length,
            eventType: 'conversion'
        });
    }

    // Trackear compra completada
    async trackPurchase(orderId, orderData) {
        await this.trackEvent('purchase', {
            orderId,
            orderData,
            eventType: 'conversion',
            revenue: orderData.total
        });
    }

    // Trackear errores
    async trackError(errorType, errorMessage, errorStack = null) {
        await this.trackEvent('error', {
            errorType,
            errorMessage,
            errorStack,
            eventType: 'error'
        });
    }

    // Trackear tiempo en página
    async trackTimeOnPage(pageName, timeSpent) {
        await this.trackEvent('time_on_page', {
            pageName,
            timeSpent,
            eventType: 'engagement'
        });
    }

    // Trackear clicks en elementos
    async trackClick(elementId, elementType, elementText = null) {
        await this.trackEvent('click', {
            elementId,
            elementType,
            elementText,
            eventType: 'interaction'
        });
    }
}

// Función para calcular métricas de productos
export const calculateProductMetrics = (products, orders) => {
    const metrics = {
        totalProducts: products.length,
        totalOrders: orders.length,
        totalRevenue: 0,
        averageOrderValue: 0,
        topProducts: [],
        lowStockProducts: [],
        outOfStockProducts: []
    };

    // Calcular ingresos totales
    orders.forEach(order => {
        metrics.totalRevenue += order.total || 0;
    });

    // Calcular valor promedio de pedido
    if (orders.length > 0) {
        metrics.averageOrderValue = metrics.totalRevenue / orders.length;
    }

    // Identificar productos con bajo stock
    products.forEach(product => {
        if (product.stock === 0) {
            metrics.outOfStockProducts.push(product);
        } else if (product.stock <= 5) {
            metrics.lowStockProducts.push(product);
        }
    });

    // Calcular productos más vendidos
    const productSales = {};
    orders.forEach(order => {
        order.items.forEach(item => {
            if (productSales[item.productId]) {
                productSales[item.productId].quantity += item.quantity;
                productSales[item.productId].revenue += item.price * item.quantity;
            } else {
                productSales[item.productId] = {
                    productId: item.productId,
                    name: item.name,
                    quantity: item.quantity,
                    revenue: item.price * item.quantity
                };
            }
        });
    });

    metrics.topProducts = Object.values(productSales)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 10);

    return metrics;
};

// Función para generar reportes
export const generateReport = (metrics, dateRange = null) => {
    const report = {
        generatedAt: new Date(),
        dateRange,
        summary: {
            totalProducts: metrics.totalProducts,
            totalOrders: metrics.totalOrders,
            totalRevenue: metrics.totalRevenue,
            averageOrderValue: metrics.averageOrderValue,
            outOfStockCount: metrics.outOfStockProducts.length,
            lowStockCount: metrics.lowStockProducts.length
        },
        topProducts: metrics.topProducts,
        alerts: []
    };

    // Generar alertas
    if (metrics.outOfStockProducts.length > 0) {
        report.alerts.push({
            type: 'warning',
            message: `${metrics.outOfStockProducts.length} productos sin stock`,
            products: metrics.outOfStockProducts.map(p => p.name)
        });
    }

    if (metrics.lowStockProducts.length > 0) {
        report.alerts.push({
            type: 'info',
            message: `${metrics.lowStockProducts.length} productos con bajo stock`,
            products: metrics.lowStockProducts.map(p => p.name)
        });
    }

    return report;
};

// Función para exportar datos de analytics
export const exportAnalyticsData = async (db, startDate, endDate) => {
    try {
        // Aquí implementarías la lógica para exportar datos de analytics
        // desde Firestore basado en el rango de fechas
        console.log('Exportando datos de analytics...');
        return {
            success: true,
            message: 'Datos exportados correctamente'
        };
    } catch (error) {
        console.error('Error exportando analytics:', error);
        return {
            success: false,
            error: error.message
        };
    }
};

export default Analytics; 