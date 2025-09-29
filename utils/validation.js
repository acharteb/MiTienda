// Utilidades de validación y manejo de errores

export class ValidationError extends Error {
    constructor(message, field = null) {
        super(message);
        this.name = 'ValidationError';
        this.field = field;
    }
}

export const validators = {
    // Validación de email
    email: (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !emailRegex.test(email)) {
            throw new ValidationError('Email inválido', 'email');
        }
        return true;
    },

    // Validación de precio
    price: (price) => {
        const numPrice = parseFloat(price);
        if (isNaN(numPrice) || numPrice < 0) {
            throw new ValidationError('Precio debe ser un número positivo', 'price');
        }
        return numPrice;
    },

    // Validación de stock
    stock: (stock) => {
        const numStock = parseInt(stock);
        if (isNaN(numStock) || numStock < 0) {
            throw new ValidationError('Stock debe ser un número entero positivo', 'stock');
        }
        return numStock;
    },

    // Validación de SKU
    sku: (sku) => {
        if (!sku || sku.trim().length < 3) {
            throw new ValidationError('SKU debe tener al menos 3 caracteres', 'sku');
        }
        return sku.trim().toUpperCase();
    },

    // Validación de nombre de producto
    productName: (name) => {
        if (!name || name.trim().length < 2) {
            throw new ValidationError('Nombre del producto debe tener al menos 2 caracteres', 'name');
        }
        return name.trim();
    },

    // Validación de cliente
    customer: (customer) => {
        if (!customer.name || customer.name.trim().length < 2) {
            throw new ValidationError('Nombre del cliente es requerido', 'customerName');
        }
        if (!customer.email) {
            throw new ValidationError('Email del cliente es requerido', 'customerEmail');
        }
        validators.email(customer.email);
        return {
            name: customer.name.trim(),
            email: customer.email.trim()
        };
    },

    // Validación de carrito
    cart: (cart) => {
        if (!cart.items || cart.items.length === 0) {
            throw new ValidationError('El carrito está vacío', 'cart');
        }
        
        for (let item of cart.items) {
            if (!item.id || !item.name || !item.price || !item.quantity) {
                throw new ValidationError('Items del carrito incompletos', 'cartItems');
            }
            if (item.quantity <= 0) {
                throw new ValidationError('Cantidad debe ser mayor a 0', 'quantity');
            }
        }
        return true;
    }
};

// Función para validar producto completo
export const validateProduct = (product) => {
    const errors = [];
    
    try {
        product.sku = validators.sku(product.sku);
    } catch (error) {
        errors.push(error.message);
    }
    
    try {
        product.name = validators.productName(product.name);
    } catch (error) {
        errors.push(error.message);
    }
    
    try {
        product.price = validators.price(product.price);
    } catch (error) {
        errors.push(error.message);
    }
    
    try {
        product.stock = validators.stock(product.stock);
    } catch (error) {
        errors.push(error.message);
    }
    
    if (errors.length > 0) {
        throw new ValidationError(errors.join(', '));
    }
    
    return product;
};

// Función para validar pedido
export const validateOrder = (order) => {
    try {
        order.customer = validators.customer(order.customer);
        validators.cart(order.cart);
        
        if (!order.total || order.total <= 0) {
            throw new ValidationError('Total del pedido inválido', 'total');
        }
        
        return order;
    } catch (error) {
        throw error;
    }
};

// Función para manejo de errores de Firebase
export const handleFirebaseError = (error) => {
    console.error('Firebase Error:', error);
    
    switch (error.code) {
        case 'permission-denied':
            return 'No tienes permisos para realizar esta acción';
        case 'unavailable':
            return 'Servicio temporalmente no disponible';
        case 'not-found':
            return 'Recurso no encontrado';
        case 'already-exists':
            return 'El recurso ya existe';
        case 'resource-exhausted':
            return 'Límite de recursos excedido';
        case 'failed-precondition':
            return 'Operación no válida en el estado actual';
        case 'aborted':
            return 'Operación cancelada';
        case 'out-of-range':
            return 'Valor fuera del rango permitido';
        case 'unimplemented':
            return 'Operación no implementada';
        case 'internal':
            return 'Error interno del servidor';
        case 'data-loss':
            return 'Pérdida de datos';
        default:
            return 'Error inesperado: ' + error.message;
    }
};

// Función para mostrar errores en la UI
export const showError = (error, toastFunction) => {
    let message = 'Error inesperado';
    
    if (error instanceof ValidationError) {
        message = error.message;
    } else if (error.code && error.code.startsWith('auth/')) {
        switch (error.code) {
            case 'auth/user-not-found':
                message = 'Usuario no encontrado';
                break;
            case 'auth/wrong-password':
                message = 'Contraseña incorrecta';
                break;
            case 'auth/invalid-email':
                message = 'Email inválido';
                break;
            case 'auth/weak-password':
                message = 'Contraseña muy débil';
                break;
            case 'auth/email-already-in-use':
                message = 'Email ya está en uso';
                break;
            default:
                message = 'Error de autenticación';
        }
    } else if (error.code && error.code.startsWith('firestore/')) {
        message = handleFirebaseError(error);
    } else {
        message = error.message || 'Error inesperado';
    }
    
    if (toastFunction) {
        toastFunction(message, 'error');
    } else {
        console.error('Error:', message);
    }
};

// Función para sanitizar datos
export const sanitizeInput = (input) => {
    if (typeof input !== 'string') return input;
    
    return input
        .trim()
        .replace(/[<>]/g, '') // Remover caracteres potencialmente peligrosos
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
};

// Función para formatear precios
export const formatPrice = (price) => {
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    }).format(price);
};

// Función para formatear fechas
export const formatDate = (date) => {
    if (date && date.seconds) {
        return new Date(date.seconds * 1000).toLocaleString('es-MX');
    }
    return new Date(date).toLocaleString('es-MX');
}; 