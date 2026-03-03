export const uploadSwagger = {
    '/api/upload': {
        post: {
            tags: ['Upload'],
            summary: 'Upload a file',
            description: 'Upload a file (video, image, document). Max size 100MB.',
            requestBody: {
                content: {
                    'multipart/form-data': {
                        schema: {
                            type: 'object',
                            properties: {
                                file: {
                                    type: 'string',
                                    format: 'binary'
                                }
                            }
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: 'File uploaded successfully',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean' },
                                    data: {
                                        type: 'object',
                                        properties: {
                                            url: { type: 'string' },
                                            filename: { type: 'string' },
                                            originalName: { type: 'string' },
                                            mimetype: { type: 'string' },
                                            size: { type: 'number' }
                                        }
                                    },
                                    message: { type: 'string' }
                                }
                            }
                        }
                    }
                },
                400: {
                    description: 'No file uploaded'
                }
            }
        }
    }
};
