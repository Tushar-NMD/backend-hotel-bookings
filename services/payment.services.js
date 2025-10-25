const crypto = require('crypto');
const axios = require('axios');

// Payment Gateway Configurations
const PAYMENT_CONFIG = {
  phonepe: {
    merchantId: process.env.PHONEPE_MERCHANT_ID || 'PGTESTPAYUAT',
    saltKey: process.env.PHONEPE_SALT_KEY || '099eb0cd-02cf-4e2a-8aca-3e6c6aff0399',
    saltIndex: process.env.PHONEPE_SALT_INDEX || '1',
    apiUrl: process.env.PHONEPE_API_URL || 'https://api-preprod.phonepe.com/apis/pg-sandbox',
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_key',
    keySecret: process.env.RAZORPAY_KEY_SECRET || 'rzp_test_secret',
    apiUrl: 'https://api.razorpay.com/v1',
  }
};

// PhonePe Payment Integration (Updated for latest API)
const createPhonePePayment = async (bookingData) => {
  try {
    const { bookingId, amount, userPhone, userName } = bookingData;
    
    const merchantTransactionId = `TXN_${bookingId}_${Date.now()}`;
    const userId = `USER_${bookingData.userId}`;
    
    // Updated PhonePe payload format
    const paymentPayload = {
      merchantId: PAYMENT_CONFIG.phonepe.merchantId,
      merchantTransactionId: merchantTransactionId,
      merchantUserId: userId,
      amount: Math.round(amount * 100), // Convert to paise and ensure integer
      redirectUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment/success?txnId=${merchantTransactionId}`,
      redirectMode: 'REDIRECT',
      callbackUrl: `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/payments/phonepe/callback`,
      mobileNumber: userPhone.toString(),
      paymentInstrument: {
        type: 'PAY_PAGE'
      }
    };

    console.log('PhonePe Payment Payload:', JSON.stringify(paymentPayload, null, 2));

    const base64Payload = Buffer.from(JSON.stringify(paymentPayload)).toString('base64');
    const stringToHash = base64Payload + '/pg/v1/pay' + PAYMENT_CONFIG.phonepe.saltKey;
    const checksum = crypto
      .createHash('sha256')
      .update(stringToHash)
      .digest('hex') + '###' + PAYMENT_CONFIG.phonepe.saltIndex;

    console.log('PhonePe API URL:', `${PAYMENT_CONFIG.phonepe.apiUrl}/pg/v1/pay`);
    console.log('PhonePe Merchant ID:', PAYMENT_CONFIG.phonepe.merchantId);

    const response = await axios.post(
      `${PAYMENT_CONFIG.phonepe.apiUrl}/pg/v1/pay`,
      {
        request: base64Payload
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': checksum,
          'accept': 'application/json'
        },
        timeout: 10000 // 10 second timeout
      }
    );

    console.log('PhonePe Response Status:', response.status);
    console.log('PhonePe Response Data:', JSON.stringify(response.data, null, 2));

    if (response.data && response.data.success === true) {
      return {
        success: true,
        paymentUrl: response.data.data.instrumentResponse.redirectInfo.url,
        transactionId: merchantTransactionId,
        paymentMethod: 'phonepe'
      };
    } else {
      console.log('PhonePe API returned success=false:', response.data);
      throw new Error(response.data?.message || 'PhonePe payment creation failed');
    }
  } catch (error) {
    console.error('PhonePe Payment Error Details:');
    console.error('Error Message:', error.message);
    console.error('Response Status:', error.response?.status);
    console.error('Response Data:', error.response?.data);
    console.error('Request Config:', {
      url: error.config?.url,
      method: error.config?.method,
      headers: error.config?.headers
    });
    
    // For development: Return working Razorpay instead of mock
    console.log('Falling back to Razorpay payment...');
    return await createRazorpayPayment(bookingData);
  }
};

// Google Pay (via Razorpay) Integration
const createGooglePayPayment = async (bookingData) => {
  try {
    const { bookingId, amount, userEmail, userName } = bookingData;
    
    const orderData = {
      amount: amount * 100, // Convert to paise
      currency: 'INR',
      receipt: `receipt_${bookingId}`,
      notes: {
        bookingId: bookingId,
        paymentMethod: 'googlepay'
      }
    };

    const auth = Buffer.from(`${PAYMENT_CONFIG.razorpay.keyId}:${PAYMENT_CONFIG.razorpay.keySecret}`).toString('base64');
    
    const response = await axios.post(
      `${PAYMENT_CONFIG.razorpay.apiUrl}/orders`,
      orderData,
      {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      orderId: response.data.id,
      amount: response.data.amount,
      currency: response.data.currency,
      keyId: PAYMENT_CONFIG.razorpay.keyId,
      paymentMethod: 'googlepay'
    };
  } catch (error) {
    console.error('Google Pay Payment Error:', error.response?.data || error.message);
    throw new Error('Failed to create Google Pay payment');
  }
};

// Paytm Payment Integration
const createPaytmPayment = async (bookingData) => {
  try {
    const { bookingId, amount, userPhone, userName } = bookingData;
    
    // For demo purposes, we'll create a mock Paytm payment URL
    // In production, you would integrate with actual Paytm API
    const transactionId = `PAYTM_${bookingId}_${Date.now()}`;
    
    return {
      success: true,
      paymentUrl: `https://securegw-stage.paytm.in/theia/processTransaction?ORDER_ID=${transactionId}`,
      transactionId: transactionId,
      paymentMethod: 'paytm',
      note: 'This is a demo URL. Integrate with actual Paytm API for production.'
    };
  } catch (error) {
    console.error('Paytm Payment Error:', error.message);
    throw new Error('Failed to create Paytm payment');
  }
};

// Razorpay Payment Integration
const createRazorpayPayment = async (bookingData) => {
  try {
    const { bookingId, amount, userEmail, userName } = bookingData;
    
    const orderData = {
      amount: amount * 100, // Convert to paise
      currency: 'INR',
      receipt: `receipt_${bookingId}`,
      notes: {
        bookingId: bookingId,
        paymentMethod: 'razorpay'
      }
    };

    const auth = Buffer.from(`${PAYMENT_CONFIG.razorpay.keyId}:${PAYMENT_CONFIG.razorpay.keySecret}`).toString('base64');
    
    const response = await axios.post(
      `${PAYMENT_CONFIG.razorpay.apiUrl}/orders`,
      orderData,
      {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      orderId: response.data.id,
      amount: response.data.amount,
      currency: response.data.currency,
      keyId: PAYMENT_CONFIG.razorpay.keyId,
      paymentMethod: 'razorpay'
    };
  } catch (error) {
    console.error('Razorpay Payment Error:', error.response?.data || error.message);
    throw new Error('Failed to create Razorpay payment');
  }
};

// Demo Payment (Always Works)
const createDemoPayment = async (bookingData) => {
  const { bookingId, amount } = bookingData;
  
  return {
    success: true,
    paymentUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment/demo?bookingId=${bookingId}&amount=${amount}&status=success`,
    transactionId: `DEMO_TXN_${bookingId}_${Date.now()}`,
    paymentMethod: 'demo',
    message: 'Demo payment - automatically successful for testing'
  };
};

// Main payment creation function
const createPayment = async (paymentMethod, bookingData) => {
  try {
    switch (paymentMethod) {
      case 'demo':
        return await createDemoPayment(bookingData);
      case 'phonepe':
        return await createPhonePePayment(bookingData);
      case 'googlepay':
        return await createGooglePayPayment(bookingData);
      case 'paytm':
        return await createPaytmPayment(bookingData);
      case 'razorpay':
        return await createRazorpayPayment(bookingData);
      default:
        throw new Error('Unsupported payment method');
    }
  } catch (error) {
    console.error(`Payment creation failed for ${paymentMethod}:`, error.message);
    
    // Return demo payment as fallback
    return await createDemoPayment(bookingData);
  }
};

// Verify PhonePe Payment
const verifyPhonePePayment = async (transactionId) => {
  try {
    const checksum = crypto
      .createHash('sha256')
      .update(`/pg/v1/status/${PAYMENT_CONFIG.phonepe.merchantId}/${transactionId}` + PAYMENT_CONFIG.phonepe.saltKey)
      .digest('hex') + '###' + PAYMENT_CONFIG.phonepe.saltIndex;

    const response = await axios.get(
      `${PAYMENT_CONFIG.phonepe.apiUrl}/pg/v1/status/${PAYMENT_CONFIG.phonepe.merchantId}/${transactionId}`,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': checksum,
          'X-MERCHANT-ID': PAYMENT_CONFIG.phonepe.merchantId,
          'accept': 'application/json'
        }
      }
    );

    return {
      success: response.data.success,
      status: response.data.data?.state,
      transactionId: response.data.data?.merchantTransactionId,
      paymentMethod: 'phonepe'
    };
  } catch (error) {
    console.error('PhonePe Verification Error:', error.response?.data || error.message);
    return { success: false, error: 'Payment verification failed' };
  }
};

module.exports = {
  createPayment,
  verifyPhonePePayment,
  PAYMENT_CONFIG
};