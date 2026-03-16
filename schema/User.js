const { Schema, model } = require('mongoose');

const purchaseSchema = new Schema({
    course: {
        type: Schema.Types.ObjectId,
        ref: 'course',
        required: true
    },
    purchaseDate: {
        type: Date,
        default: Date.now
    },
    status: {
        type: String,
        enum: ['completed', 'pending', 'refunded', 'expired'],
        default: 'completed'
    }
}, { timestamps: true })

const videoProgressSchema = new Schema({
    courseId: {
        type: Schema.Types.ObjectId,
        ref: 'course',
        required: true
    },
    videoId: {
        type: Schema.Types.ObjectId,
        required: true
    },
    watchedDuration: {
        type: Number, // in seconds
        default: 0,
        min: [0, 'Watched duration cannot be negative']
    },
    totalDuration: {
        type: Number, // in seconds
        required: true,
        min: [1, 'Total duration must be at least 1 second']
    },
    isCompleted: {
        type: Boolean,
        default: false
    },
    completedAt: {
        type: Date
    },
    startedAt: {
        type: Date,
        default: 'Mon Sep 15 2025 09:39:53 GMT-0400 (Eastern Daylight Time)'
    },
    lastWatchedAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true })

const userSchema = new Schema({
    firstName: {
        type: String,
        required: true,
    },
    lastName: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    phone: {
        type: String
    },
    company: {
        type: String,
        required: false,
    },
    country: {
        type: String,
        enum: ['US', 'CA'],
        required: [true, 'Country is required']
    },
    address: {
        type: String,
        required: [true, 'Address is required']
    },
    state: {
        type: String,
        enum: ['FL', 'AB','NT','NU','YT','NB','NL','PE','NS','ON', 'QC'],
        required: [true, 'Select Valid State']
    },
    password: {
        type: String
    },
    role: {
        type: String,
        enum: ['admin', 'user'],
        default: 'user'
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    resetPasswordOTP: {
        type: String,
        default: null
    },
    resetPasswordOTPExpires: {
        type: Date,
        default: null
    },
    purchasedCourses: [purchaseSchema],
    videoProgress: [videoProgressSchema],
    courseProgress: [{
        courseId: {
            type: Schema.Types.ObjectId,
            ref: 'course',
            required: true
        },
        completedVideos: {
            type: Number,
            default: 0
        },
        totalVideos: {
            type: Number,
            default: 0
        },
        progressPercentage: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },
        lastAccessedAt: {
            type: Date,
            default: Date.now
        },
        isCompleted: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date
        }
    }]
}, { timestamps: true })

const User = model('user', userSchema)
module.exports = User;