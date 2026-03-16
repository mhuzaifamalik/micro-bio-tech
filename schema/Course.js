const { Schema, model } = require('mongoose');

const videoSchema = new Schema({
    title: {
        type: String,
        required: [true, 'Video title is required'],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    duration: {
        type: Number, // in seconds
        required: [true, 'Duration is required'],
        min: [1, 'Duration must be at least 1 second']
    },
    videoUrl: {
        type: String,
        required: [true, 'Video URL is required']
    },
    thumbnailUrl: {
        type: String,
        // required: [true, 'Thumbnail URL is required']
    },
    order: {
        type: Number,
        // required: [true, 'Order is required'],
        min: [0, 'Order must be at least 0']
    },
    isPreview: {
        type: Boolean,
        default: false
    },
    captions: [{
        language: String,
        url: String
    }]
}, { timestamps: true });

const courseSchema = new Schema({
    title: {
        type: String,
        required: [true, 'Course title is required'],
        trim: true,
        maxlength: [100, 'Title cannot exceed 100 characters']
    },
    subtitle: {
        type: String,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    shortDescription: {
        type: String,
        trim: true,
        maxlength: [160, 'Short description cannot exceed 160 characters']
    },
    thumbnailUrl: {
        type: String,
        required: [true, 'Thumbnail URL is required']
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
        min: [0, 'Price cannot be negative']
    },
    currency: {
        type: String,
        default: 'USD'
    },
    language: {
        type: String,
        enum: ['English', 'French'],
        default: 'English'
    },
    discount: {
        amount: Number,
        expires: Date
    },
    totalHours: {
        type: Number,
        default: 0
    },
    totalLectures: {
        type: Number,
        default: 0
    },
    assets: [{
        type: String,
    }],
    modules: [videoSchema]
}, { timestamps: true });

const Course = model('course', courseSchema);
module.exports = Course;