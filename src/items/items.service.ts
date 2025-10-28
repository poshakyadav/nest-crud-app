import { Injectable } from '@nestjs/common';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ItemsService {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName = 'Items';

  constructor() {
    const client = new DynamoDBClient({
      endpoint: 'http://localhost:8000', // Local endpoint; remove for production
      region: 'us-east-1',
      credentials: { accessKeyId: 'fake', secretAccessKey: 'fake' }, // Fake for local
    });
    this.docClient = DynamoDBDocumentClient.from(client);
  }

  async create(createItemDto: CreateItemDto) {
    const id = uuidv4();
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { id, ...createItemDto },
      }),
    );
    return { id, ...createItemDto };
  }

  async findAll() {
    const result = await this.docClient.send(
      new ScanCommand({ TableName: this.tableName }),
    );
    return result.Items || [];
  }

  async findOne(id: string) {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { id },
      }),
    );
    return result.Item;
  }

  async update(id: string, updateItemDto: UpdateItemDto) {
    if (!updateItemDto || Object.keys(updateItemDto).length === 0) {
      throw new Error('No update data provided');
    }

    const updateExpressions: string[] = [];
    const expressionAttributeNames: Record<string, string> = {};
    const expressionAttributeValues: Record<string, any> = {};

    for (const [key, value] of Object.entries(updateItemDto)) {
      const placeholderName = `#${key}`;
      const placeholderValue = `:${key}`;

      updateExpressions.push(`${placeholderName} = ${placeholderValue}`);
      expressionAttributeNames[placeholderName] = key;
      expressionAttributeValues[placeholderValue] = value;
    }

    const command = new UpdateCommand({
      TableName: this.tableName,
      Key: { id },
      UpdateExpression: 'SET ' + updateExpressions.join(', '),
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
      ReturnValues: 'ALL_NEW', // Optional: returns updated item
    });

    const result = await this.docClient.send(command);
    return result.Attributes; // Returns the updated item
  }

  async remove(id: string) {
    await this.docClient.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { id },
      }),
    );
    return { deleted: true };
  }
}
