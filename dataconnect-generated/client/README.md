# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `default`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `React README`, you can find it at [`client/react/README.md`](./react/README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetMyProfile*](#getmyprofile)
  - [*GetMySubjects*](#getmysubjects)
  - [*GetMySubjectTopics*](#getmysubjecttopics)
  - [*GetMyNotes*](#getmynotes)
  - [*GetMyNotesForSubject*](#getmynotesforsubject)
  - [*GetMyStudyPreference*](#getmystudypreference)
  - [*GetMyStudyPlans*](#getmystudyplans)
  - [*GetMyActiveStudyPlanTasks*](#getmyactivestudyplantasks)
  - [*GetMyQuizzes*](#getmyquizzes)
  - [*GetMyFlashcardDecks*](#getmyflashcarddecks)
  - [*GetMyGamificationProfile*](#getmygamificationprofile)
  - [*GetMyAchievements*](#getmyachievements)
  - [*GetMyCreditReservations*](#getmycreditreservations)
  - [*GetMySubscription*](#getmysubscription)
  - [*GetAvailableAIModels*](#getavailableaimodels)
  - [*GetMyAIUsageLogs*](#getmyaiusagelogs)
  - [*GetMyPayments*](#getmypayments)
  - [*GetMyReviewTopics*](#getmyreviewtopics)
- [**Mutations**](#mutations)
  - [*CreateMyProfile*](#createmyprofile)
  - [*CreateMySubject*](#createmysubject)
  - [*UpdateMySubject*](#updatemysubject)
  - [*DeleteMySubject*](#deletemysubject)
  - [*CreateMyTopic*](#createmytopic)
  - [*UpdateMyTopic*](#updatemytopic)
  - [*DeleteMyTopic*](#deletemytopic)
  - [*CreateMyNote*](#createmynote)
  - [*UpdateMyNote*](#updatemynote)
  - [*DeleteMyNote*](#deletemynote)
  - [*CreateMyStudyPreference*](#createmystudypreference)
  - [*UpdateMyStudyPreference*](#updatemystudypreference)
  - [*UpdateMyProfile*](#updatemyprofile)
  - [*CreateMyStudyPlan*](#createmystudyplan)
  - [*UpdateMyStudyPlan*](#updatemystudyplan)
  - [*DeleteMyStudyPlan*](#deletemystudyplan)
  - [*CreateMyStudyTask*](#createmystudytask)
  - [*UpdateMyStudyTask*](#updatemystudytask)
  - [*DeleteMyStudyTask*](#deletemystudytask)
  - [*CreateMyQuiz*](#createmyquiz)
  - [*UpdateMyQuiz*](#updatemyquiz)
  - [*DeleteMyQuiz*](#deletemyquiz)
  - [*CreateMyQuizQuestion*](#createmyquizquestion)
  - [*UpdateMyQuizQuestion*](#updatemyquizquestion)
  - [*DeleteMyQuizQuestion*](#deletemyquizquestion)
  - [*RecordMyQuizAttempt*](#recordmyquizattempt)
  - [*CreateMyFlashcardDeck*](#createmyflashcarddeck)
  - [*UpdateMyFlashcardDeck*](#updatemyflashcarddeck)
  - [*DeleteMyFlashcardDeck*](#deletemyflashcarddeck)
  - [*CreateMyFlashcard*](#createmyflashcard)
  - [*UpdateMyFlashcard*](#updatemyflashcard)
  - [*DeleteMyFlashcard*](#deletemyflashcard)
  - [*AdminCreateUserGamificationProfile*](#admincreateusergamificationprofile)
  - [*AdminUpdateUserGamificationProfile*](#adminupdateusergamificationprofile)
  - [*AdminDeleteUserGamificationProfile*](#admindeleteusergamificationprofile)
  - [*AdminCreateUserAchievement*](#admincreateuserachievement)
  - [*AdminDeleteUserAchievement*](#admindeleteuserachievement)
  - [*UpdateMyTopicReview*](#updatemytopicreview)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `default`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@smartstudy/dataconnect-client-generated` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@smartstudy/dataconnect-client-generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetMyProfile
You can execute the `GetMyProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyProfile(vars: GetMyProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, GetMyProfileVariables>;

interface GetMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyProfileVariables): QueryRef<GetMyProfileData, GetMyProfileVariables>;
}
export const getMyProfileRef: GetMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyProfile(dc: DataConnect, vars: GetMyProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, GetMyProfileVariables>;

interface GetMyProfileRef {
  ...
  (dc: DataConnect, vars: GetMyProfileVariables): QueryRef<GetMyProfileData, GetMyProfileVariables>;
}
export const getMyProfileRef: GetMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyProfileRef:
```typescript
const name = getMyProfileRef.operationName;
console.log(name);
```

### Variables
The `GetMyProfile` query requires an argument of type `GetMyProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyProfileVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetMyProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyProfileData {
  profiles: ({
    id: UUIDString;
    userId: string;
    name: string;
    university: string;
    onboardingCompleted: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Profile_Key)[];
}
```
### Using `GetMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyProfile, GetMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyProfile` query requires an argument of type `GetMyProfileVariables`:
const getMyProfileVars: GetMyProfileVariables = {
  userId: ..., 
};

// Call the `getMyProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyProfile(getMyProfileVars);
// Variables can be defined inline as well.
const { data } = await getMyProfile({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyProfile(dataConnect, getMyProfileVars);

console.log(data.profiles);

// Or, you can use the `Promise` API.
getMyProfile(getMyProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profiles);
});
```

### Using `GetMyProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyProfileRef, GetMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyProfile` query requires an argument of type `GetMyProfileVariables`:
const getMyProfileVars: GetMyProfileVariables = {
  userId: ..., 
};

// Call the `getMyProfileRef()` function to get a reference to the query.
const ref = getMyProfileRef(getMyProfileVars);
// Variables can be defined inline as well.
const ref = getMyProfileRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyProfileRef(dataConnect, getMyProfileVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.profiles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.profiles);
});
```

## GetMySubjects
You can execute the `GetMySubjects` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMySubjects(options?: ExecuteQueryOptions): QueryPromise<GetMySubjectsData, undefined>;

interface GetMySubjectsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMySubjectsData, undefined>;
}
export const getMySubjectsRef: GetMySubjectsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMySubjects(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectsData, undefined>;

interface GetMySubjectsRef {
  ...
  (dc: DataConnect): QueryRef<GetMySubjectsData, undefined>;
}
export const getMySubjectsRef: GetMySubjectsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMySubjectsRef:
```typescript
const name = getMySubjectsRef.operationName;
console.log(name);
```

### Variables
The `GetMySubjects` query has no variables.
### Return Type
Recall that executing the `GetMySubjects` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMySubjectsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMySubjectsData {
  subjects: ({
    id: UUIDString;
    userId: string;
    name: string;
    examDate: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}
```
### Using `GetMySubjects`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMySubjects } from '@smartstudy/dataconnect-client-generated';


// Call the `getMySubjects()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMySubjects();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMySubjects(dataConnect);

console.log(data.subjects);

// Or, you can use the `Promise` API.
getMySubjects().then((response) => {
  const data = response.data;
  console.log(data.subjects);
});
```

### Using `GetMySubjects`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMySubjectsRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getMySubjectsRef()` function to get a reference to the query.
const ref = getMySubjectsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMySubjectsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.subjects);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.subjects);
});
```

## GetMySubjectTopics
You can execute the `GetMySubjectTopics` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMySubjectTopics(vars: GetMySubjectTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;

interface GetMySubjectTopicsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMySubjectTopicsVariables): QueryRef<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
}
export const getMySubjectTopicsRef: GetMySubjectTopicsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMySubjectTopics(dc: DataConnect, vars: GetMySubjectTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;

interface GetMySubjectTopicsRef {
  ...
  (dc: DataConnect, vars: GetMySubjectTopicsVariables): QueryRef<GetMySubjectTopicsData, GetMySubjectTopicsVariables>;
}
export const getMySubjectTopicsRef: GetMySubjectTopicsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMySubjectTopicsRef:
```typescript
const name = getMySubjectTopicsRef.operationName;
console.log(name);
```

### Variables
The `GetMySubjectTopics` query requires an argument of type `GetMySubjectTopicsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMySubjectTopicsVariables {
  subjectId: UUIDString;
}
```
### Return Type
Recall that executing the `GetMySubjectTopics` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMySubjectTopicsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMySubjectTopicsData {
  subjects: ({
    id: UUIDString;
    topics: ({
      id: UUIDString;
      subjectId: UUIDString;
      name: string;
      confidence: number;
      status: TopicStatus;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Topic_Key)[];
  } & Subject_Key)[];
}
```
### Using `GetMySubjectTopics`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMySubjectTopics, GetMySubjectTopicsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMySubjectTopics` query requires an argument of type `GetMySubjectTopicsVariables`:
const getMySubjectTopicsVars: GetMySubjectTopicsVariables = {
  subjectId: ..., 
};

// Call the `getMySubjectTopics()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMySubjectTopics(getMySubjectTopicsVars);
// Variables can be defined inline as well.
const { data } = await getMySubjectTopics({ subjectId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMySubjectTopics(dataConnect, getMySubjectTopicsVars);

console.log(data.subjects);

// Or, you can use the `Promise` API.
getMySubjectTopics(getMySubjectTopicsVars).then((response) => {
  const data = response.data;
  console.log(data.subjects);
});
```

### Using `GetMySubjectTopics`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMySubjectTopicsRef, GetMySubjectTopicsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMySubjectTopics` query requires an argument of type `GetMySubjectTopicsVariables`:
const getMySubjectTopicsVars: GetMySubjectTopicsVariables = {
  subjectId: ..., 
};

// Call the `getMySubjectTopicsRef()` function to get a reference to the query.
const ref = getMySubjectTopicsRef(getMySubjectTopicsVars);
// Variables can be defined inline as well.
const ref = getMySubjectTopicsRef({ subjectId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMySubjectTopicsRef(dataConnect, getMySubjectTopicsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.subjects);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.subjects);
});
```

## GetMyNotes
You can execute the `GetMyNotes` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyNotes(options?: ExecuteQueryOptions): QueryPromise<GetMyNotesData, undefined>;

interface GetMyNotesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyNotesData, undefined>;
}
export const getMyNotesRef: GetMyNotesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyNotes(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesData, undefined>;

interface GetMyNotesRef {
  ...
  (dc: DataConnect): QueryRef<GetMyNotesData, undefined>;
}
export const getMyNotesRef: GetMyNotesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyNotesRef:
```typescript
const name = getMyNotesRef.operationName;
console.log(name);
```

### Variables
The `GetMyNotes` query has no variables.
### Return Type
Recall that executing the `GetMyNotes` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyNotesData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyNotesData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}
```
### Using `GetMyNotes`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyNotes } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyNotes()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyNotes();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyNotes(dataConnect);

console.log(data.notes);

// Or, you can use the `Promise` API.
getMyNotes().then((response) => {
  const data = response.data;
  console.log(data.notes);
});
```

### Using `GetMyNotes`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyNotesRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyNotesRef()` function to get a reference to the query.
const ref = getMyNotesRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyNotesRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.notes);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.notes);
});
```

## GetMyNotesForSubject
You can execute the `GetMyNotesForSubject` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyNotesForSubject(vars: GetMyNotesForSubjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;

interface GetMyNotesForSubjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyNotesForSubjectVariables): QueryRef<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
}
export const getMyNotesForSubjectRef: GetMyNotesForSubjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyNotesForSubject(dc: DataConnect, vars: GetMyNotesForSubjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;

interface GetMyNotesForSubjectRef {
  ...
  (dc: DataConnect, vars: GetMyNotesForSubjectVariables): QueryRef<GetMyNotesForSubjectData, GetMyNotesForSubjectVariables>;
}
export const getMyNotesForSubjectRef: GetMyNotesForSubjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyNotesForSubjectRef:
```typescript
const name = getMyNotesForSubjectRef.operationName;
console.log(name);
```

### Variables
The `GetMyNotesForSubject` query requires an argument of type `GetMyNotesForSubjectVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyNotesForSubjectVariables {
  subjectId: UUIDString;
}
```
### Return Type
Recall that executing the `GetMyNotesForSubject` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyNotesForSubjectData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyNotesForSubjectData {
  notes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    content: string;
    summary?: string | null;
    keyConcepts?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Note_Key)[];
}
```
### Using `GetMyNotesForSubject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyNotesForSubject, GetMyNotesForSubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyNotesForSubject` query requires an argument of type `GetMyNotesForSubjectVariables`:
const getMyNotesForSubjectVars: GetMyNotesForSubjectVariables = {
  subjectId: ..., 
};

// Call the `getMyNotesForSubject()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyNotesForSubject(getMyNotesForSubjectVars);
// Variables can be defined inline as well.
const { data } = await getMyNotesForSubject({ subjectId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyNotesForSubject(dataConnect, getMyNotesForSubjectVars);

console.log(data.notes);

// Or, you can use the `Promise` API.
getMyNotesForSubject(getMyNotesForSubjectVars).then((response) => {
  const data = response.data;
  console.log(data.notes);
});
```

### Using `GetMyNotesForSubject`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyNotesForSubjectRef, GetMyNotesForSubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyNotesForSubject` query requires an argument of type `GetMyNotesForSubjectVariables`:
const getMyNotesForSubjectVars: GetMyNotesForSubjectVariables = {
  subjectId: ..., 
};

// Call the `getMyNotesForSubjectRef()` function to get a reference to the query.
const ref = getMyNotesForSubjectRef(getMyNotesForSubjectVars);
// Variables can be defined inline as well.
const ref = getMyNotesForSubjectRef({ subjectId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyNotesForSubjectRef(dataConnect, getMyNotesForSubjectVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.notes);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.notes);
});
```

## GetMyStudyPreference
You can execute the `GetMyStudyPreference` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyStudyPreference(options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPreferenceData, undefined>;

interface GetMyStudyPreferenceRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyStudyPreferenceData, undefined>;
}
export const getMyStudyPreferenceRef: GetMyStudyPreferenceRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyStudyPreference(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPreferenceData, undefined>;

interface GetMyStudyPreferenceRef {
  ...
  (dc: DataConnect): QueryRef<GetMyStudyPreferenceData, undefined>;
}
export const getMyStudyPreferenceRef: GetMyStudyPreferenceRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyStudyPreferenceRef:
```typescript
const name = getMyStudyPreferenceRef.operationName;
console.log(name);
```

### Variables
The `GetMyStudyPreference` query has no variables.
### Return Type
Recall that executing the `GetMyStudyPreference` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyStudyPreferenceData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyStudyPreferenceData {
  studyPreferences: ({
    id: UUIDString;
    userId: string;
    weekdayMinutes: number;
    weekendMinutes: number;
    preferredPeriod: PreferredStudyPeriod;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & StudyPreference_Key)[];
}
```
### Using `GetMyStudyPreference`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyStudyPreference } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyStudyPreference()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyStudyPreference();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyStudyPreference(dataConnect);

console.log(data.studyPreferences);

// Or, you can use the `Promise` API.
getMyStudyPreference().then((response) => {
  const data = response.data;
  console.log(data.studyPreferences);
});
```

### Using `GetMyStudyPreference`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyStudyPreferenceRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyStudyPreferenceRef()` function to get a reference to the query.
const ref = getMyStudyPreferenceRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyStudyPreferenceRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.studyPreferences);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPreferences);
});
```

## GetMyStudyPlans
You can execute the `GetMyStudyPlans` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyStudyPlans(vars?: GetMyStudyPlansVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPlansData, GetMyStudyPlansVariables>;

interface GetMyStudyPlansRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyStudyPlansVariables): QueryRef<GetMyStudyPlansData, GetMyStudyPlansVariables>;
}
export const getMyStudyPlansRef: GetMyStudyPlansRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyStudyPlans(dc: DataConnect, vars?: GetMyStudyPlansVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyStudyPlansData, GetMyStudyPlansVariables>;

interface GetMyStudyPlansRef {
  ...
  (dc: DataConnect, vars?: GetMyStudyPlansVariables): QueryRef<GetMyStudyPlansData, GetMyStudyPlansVariables>;
}
export const getMyStudyPlansRef: GetMyStudyPlansRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyStudyPlansRef:
```typescript
const name = getMyStudyPlansRef.operationName;
console.log(name);
```

### Variables
The `GetMyStudyPlans` query has an optional argument of type `GetMyStudyPlansVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyStudyPlansVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyStudyPlans` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyStudyPlansData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyStudyPlansData {
  studyPlans: ({
    id: UUIDString;
    userId: string;
    version: number;
    isActive: boolean;
    summary?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}
```
### Using `GetMyStudyPlans`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyStudyPlans, GetMyStudyPlansVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyStudyPlans` query has an optional argument of type `GetMyStudyPlansVariables`:
const getMyStudyPlansVars: GetMyStudyPlansVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyStudyPlans()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyStudyPlans(getMyStudyPlansVars);
// Variables can be defined inline as well.
const { data } = await getMyStudyPlans({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyStudyPlansVariables` argument.
const { data } = await getMyStudyPlans();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyStudyPlans(dataConnect, getMyStudyPlansVars);

console.log(data.studyPlans);

// Or, you can use the `Promise` API.
getMyStudyPlans(getMyStudyPlansVars).then((response) => {
  const data = response.data;
  console.log(data.studyPlans);
});
```

### Using `GetMyStudyPlans`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyStudyPlansRef, GetMyStudyPlansVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyStudyPlans` query has an optional argument of type `GetMyStudyPlansVariables`:
const getMyStudyPlansVars: GetMyStudyPlansVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyStudyPlansRef()` function to get a reference to the query.
const ref = getMyStudyPlansRef(getMyStudyPlansVars);
// Variables can be defined inline as well.
const ref = getMyStudyPlansRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyStudyPlansVariables` argument.
const ref = getMyStudyPlansRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyStudyPlansRef(dataConnect, getMyStudyPlansVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.studyPlans);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPlans);
});
```

## GetMyActiveStudyPlanTasks
You can execute the `GetMyActiveStudyPlanTasks` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyActiveStudyPlanTasks(vars: GetMyActiveStudyPlanTasksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;

interface GetMyActiveStudyPlanTasksRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyActiveStudyPlanTasksVariables): QueryRef<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
}
export const getMyActiveStudyPlanTasksRef: GetMyActiveStudyPlanTasksRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyActiveStudyPlanTasks(dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;

interface GetMyActiveStudyPlanTasksRef {
  ...
  (dc: DataConnect, vars: GetMyActiveStudyPlanTasksVariables): QueryRef<GetMyActiveStudyPlanTasksData, GetMyActiveStudyPlanTasksVariables>;
}
export const getMyActiveStudyPlanTasksRef: GetMyActiveStudyPlanTasksRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyActiveStudyPlanTasksRef:
```typescript
const name = getMyActiveStudyPlanTasksRef.operationName;
console.log(name);
```

### Variables
The `GetMyActiveStudyPlanTasks` query requires an argument of type `GetMyActiveStudyPlanTasksVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyActiveStudyPlanTasksVariables {
  startDate: TimestampString;
  endDate: TimestampString;
}
```
### Return Type
Recall that executing the `GetMyActiveStudyPlanTasks` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyActiveStudyPlanTasksData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyActiveStudyPlanTasksData {
  studyPlans: ({
    id: UUIDString;
    version: number;
    summary?: string | null;
    tasks: ({
      id: UUIDString;
      planId: UUIDString;
      subjectId?: UUIDString | null;
      topicId?: UUIDString | null;
      title: string;
      subjectName: string;
      date: TimestampString;
      durationMinutes: number;
      actualMinutes: number;
      priority: PriorityLevel;
      taskType: string;
      reason?: string | null;
      completed: boolean;
      completedAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & StudyTask_Key)[];
  } & StudyPlan_Key)[];
}
```
### Using `GetMyActiveStudyPlanTasks`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyActiveStudyPlanTasks, GetMyActiveStudyPlanTasksVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyActiveStudyPlanTasks` query requires an argument of type `GetMyActiveStudyPlanTasksVariables`:
const getMyActiveStudyPlanTasksVars: GetMyActiveStudyPlanTasksVariables = {
  startDate: ..., 
  endDate: ..., 
};

// Call the `getMyActiveStudyPlanTasks()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyActiveStudyPlanTasks(getMyActiveStudyPlanTasksVars);
// Variables can be defined inline as well.
const { data } = await getMyActiveStudyPlanTasks({ startDate: ..., endDate: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyActiveStudyPlanTasks(dataConnect, getMyActiveStudyPlanTasksVars);

console.log(data.studyPlans);

// Or, you can use the `Promise` API.
getMyActiveStudyPlanTasks(getMyActiveStudyPlanTasksVars).then((response) => {
  const data = response.data;
  console.log(data.studyPlans);
});
```

### Using `GetMyActiveStudyPlanTasks`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyActiveStudyPlanTasksRef, GetMyActiveStudyPlanTasksVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyActiveStudyPlanTasks` query requires an argument of type `GetMyActiveStudyPlanTasksVariables`:
const getMyActiveStudyPlanTasksVars: GetMyActiveStudyPlanTasksVariables = {
  startDate: ..., 
  endDate: ..., 
};

// Call the `getMyActiveStudyPlanTasksRef()` function to get a reference to the query.
const ref = getMyActiveStudyPlanTasksRef(getMyActiveStudyPlanTasksVars);
// Variables can be defined inline as well.
const ref = getMyActiveStudyPlanTasksRef({ startDate: ..., endDate: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyActiveStudyPlanTasksRef(dataConnect, getMyActiveStudyPlanTasksVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.studyPlans);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPlans);
});
```

## GetMyQuizzes
You can execute the `GetMyQuizzes` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyQuizzes(vars?: GetMyQuizzesVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyQuizzesData, GetMyQuizzesVariables>;

interface GetMyQuizzesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyQuizzesVariables): QueryRef<GetMyQuizzesData, GetMyQuizzesVariables>;
}
export const getMyQuizzesRef: GetMyQuizzesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyQuizzes(dc: DataConnect, vars?: GetMyQuizzesVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyQuizzesData, GetMyQuizzesVariables>;

interface GetMyQuizzesRef {
  ...
  (dc: DataConnect, vars?: GetMyQuizzesVariables): QueryRef<GetMyQuizzesData, GetMyQuizzesVariables>;
}
export const getMyQuizzesRef: GetMyQuizzesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyQuizzesRef:
```typescript
const name = getMyQuizzesRef.operationName;
console.log(name);
```

### Variables
The `GetMyQuizzes` query has an optional argument of type `GetMyQuizzesVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyQuizzesVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyQuizzes` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyQuizzesData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyQuizzesData {
  quizzes: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    noteId?: UUIDString | null;
    title: string;
    difficulty: string;
    createdAt: TimestampString;
    questions: ({
      id: UUIDString;
      quizId: UUIDString;
      question: string;
      type: string;
      options: string;
      answer: string;
      explanation: string;
    } & QuizQuestion_Key)[];
    attempts: ({
      id: UUIDString;
      userId: string;
      quizId: UUIDString;
      score: number;
      totalQuestions: number;
      createdAt: TimestampString;
    } & QuizAttempt_Key)[];
  } & Quiz_Key)[];
}
```
### Using `GetMyQuizzes`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyQuizzes, GetMyQuizzesVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyQuizzes` query has an optional argument of type `GetMyQuizzesVariables`:
const getMyQuizzesVars: GetMyQuizzesVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyQuizzes()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyQuizzes(getMyQuizzesVars);
// Variables can be defined inline as well.
const { data } = await getMyQuizzes({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyQuizzesVariables` argument.
const { data } = await getMyQuizzes();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyQuizzes(dataConnect, getMyQuizzesVars);

console.log(data.quizzes);

// Or, you can use the `Promise` API.
getMyQuizzes(getMyQuizzesVars).then((response) => {
  const data = response.data;
  console.log(data.quizzes);
});
```

### Using `GetMyQuizzes`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyQuizzesRef, GetMyQuizzesVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyQuizzes` query has an optional argument of type `GetMyQuizzesVariables`:
const getMyQuizzesVars: GetMyQuizzesVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyQuizzesRef()` function to get a reference to the query.
const ref = getMyQuizzesRef(getMyQuizzesVars);
// Variables can be defined inline as well.
const ref = getMyQuizzesRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyQuizzesVariables` argument.
const ref = getMyQuizzesRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyQuizzesRef(dataConnect, getMyQuizzesVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.quizzes);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.quizzes);
});
```

## GetMyFlashcardDecks
You can execute the `GetMyFlashcardDecks` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyFlashcardDecks(vars?: GetMyFlashcardDecksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;

interface GetMyFlashcardDecksRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyFlashcardDecksVariables): QueryRef<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
}
export const getMyFlashcardDecksRef: GetMyFlashcardDecksRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyFlashcardDecks(dc: DataConnect, vars?: GetMyFlashcardDecksVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;

interface GetMyFlashcardDecksRef {
  ...
  (dc: DataConnect, vars?: GetMyFlashcardDecksVariables): QueryRef<GetMyFlashcardDecksData, GetMyFlashcardDecksVariables>;
}
export const getMyFlashcardDecksRef: GetMyFlashcardDecksRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyFlashcardDecksRef:
```typescript
const name = getMyFlashcardDecksRef.operationName;
console.log(name);
```

### Variables
The `GetMyFlashcardDecks` query has an optional argument of type `GetMyFlashcardDecksVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyFlashcardDecksVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyFlashcardDecks` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyFlashcardDecksData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyFlashcardDecksData {
  flashcardDecks: ({
    id: UUIDString;
    userId: string;
    subjectId?: UUIDString | null;
    topicId?: UUIDString | null;
    title: string;
    createdAt: TimestampString;
    cards: ({
      id: UUIDString;
      deckId: UUIDString;
      topicId?: UUIDString | null;
      front: string;
      back: string;
      reviewStage: number;
      lastReviewedAt?: TimestampString | null;
      nextReviewAt?: TimestampString | null;
      createdAt: TimestampString;
      updatedAt: TimestampString;
    } & Flashcard_Key)[];
  } & FlashcardDeck_Key)[];
}
```
### Using `GetMyFlashcardDecks`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyFlashcardDecks, GetMyFlashcardDecksVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyFlashcardDecks` query has an optional argument of type `GetMyFlashcardDecksVariables`:
const getMyFlashcardDecksVars: GetMyFlashcardDecksVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyFlashcardDecks()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyFlashcardDecks(getMyFlashcardDecksVars);
// Variables can be defined inline as well.
const { data } = await getMyFlashcardDecks({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyFlashcardDecksVariables` argument.
const { data } = await getMyFlashcardDecks();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyFlashcardDecks(dataConnect, getMyFlashcardDecksVars);

console.log(data.flashcardDecks);

// Or, you can use the `Promise` API.
getMyFlashcardDecks(getMyFlashcardDecksVars).then((response) => {
  const data = response.data;
  console.log(data.flashcardDecks);
});
```

### Using `GetMyFlashcardDecks`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyFlashcardDecksRef, GetMyFlashcardDecksVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyFlashcardDecks` query has an optional argument of type `GetMyFlashcardDecksVariables`:
const getMyFlashcardDecksVars: GetMyFlashcardDecksVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyFlashcardDecksRef()` function to get a reference to the query.
const ref = getMyFlashcardDecksRef(getMyFlashcardDecksVars);
// Variables can be defined inline as well.
const ref = getMyFlashcardDecksRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyFlashcardDecksVariables` argument.
const ref = getMyFlashcardDecksRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyFlashcardDecksRef(dataConnect, getMyFlashcardDecksVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.flashcardDecks);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcardDecks);
});
```

## GetMyGamificationProfile
You can execute the `GetMyGamificationProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyGamificationProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyGamificationProfileData, undefined>;

interface GetMyGamificationProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyGamificationProfileData, undefined>;
}
export const getMyGamificationProfileRef: GetMyGamificationProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyGamificationProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyGamificationProfileData, undefined>;

interface GetMyGamificationProfileRef {
  ...
  (dc: DataConnect): QueryRef<GetMyGamificationProfileData, undefined>;
}
export const getMyGamificationProfileRef: GetMyGamificationProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyGamificationProfileRef:
```typescript
const name = getMyGamificationProfileRef.operationName;
console.log(name);
```

### Variables
The `GetMyGamificationProfile` query has no variables.
### Return Type
Recall that executing the `GetMyGamificationProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyGamificationProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyGamificationProfileData {
  gamificationProfiles: ({
    id: UUIDString;
    userId: string;
    xp: number;
    level: number;
    streakDays: number;
    lastStudyDate?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & GamificationProfile_Key)[];
}
```
### Using `GetMyGamificationProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyGamificationProfile } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyGamificationProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyGamificationProfile();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyGamificationProfile(dataConnect);

console.log(data.gamificationProfiles);

// Or, you can use the `Promise` API.
getMyGamificationProfile().then((response) => {
  const data = response.data;
  console.log(data.gamificationProfiles);
});
```

### Using `GetMyGamificationProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyGamificationProfileRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getMyGamificationProfileRef()` function to get a reference to the query.
const ref = getMyGamificationProfileRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyGamificationProfileRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.gamificationProfiles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfiles);
});
```

## GetMyAchievements
You can execute the `GetMyAchievements` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyAchievements(vars?: GetMyAchievementsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAchievementsData, GetMyAchievementsVariables>;

interface GetMyAchievementsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyAchievementsVariables): QueryRef<GetMyAchievementsData, GetMyAchievementsVariables>;
}
export const getMyAchievementsRef: GetMyAchievementsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyAchievements(dc: DataConnect, vars?: GetMyAchievementsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAchievementsData, GetMyAchievementsVariables>;

interface GetMyAchievementsRef {
  ...
  (dc: DataConnect, vars?: GetMyAchievementsVariables): QueryRef<GetMyAchievementsData, GetMyAchievementsVariables>;
}
export const getMyAchievementsRef: GetMyAchievementsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyAchievementsRef:
```typescript
const name = getMyAchievementsRef.operationName;
console.log(name);
```

### Variables
The `GetMyAchievements` query has an optional argument of type `GetMyAchievementsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyAchievementsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyAchievements` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyAchievementsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyAchievementsData {
  userAchievements: ({
    id: UUIDString;
    userId: string;
    achievementKey: string;
    unlockedAt: TimestampString;
  } & UserAchievement_Key)[];
}
```
### Using `GetMyAchievements`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyAchievements, GetMyAchievementsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyAchievements` query has an optional argument of type `GetMyAchievementsVariables`:
const getMyAchievementsVars: GetMyAchievementsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyAchievements()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyAchievements(getMyAchievementsVars);
// Variables can be defined inline as well.
const { data } = await getMyAchievements({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyAchievementsVariables` argument.
const { data } = await getMyAchievements();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyAchievements(dataConnect, getMyAchievementsVars);

console.log(data.userAchievements);

// Or, you can use the `Promise` API.
getMyAchievements(getMyAchievementsVars).then((response) => {
  const data = response.data;
  console.log(data.userAchievements);
});
```

### Using `GetMyAchievements`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyAchievementsRef, GetMyAchievementsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyAchievements` query has an optional argument of type `GetMyAchievementsVariables`:
const getMyAchievementsVars: GetMyAchievementsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyAchievementsRef()` function to get a reference to the query.
const ref = getMyAchievementsRef(getMyAchievementsVars);
// Variables can be defined inline as well.
const ref = getMyAchievementsRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyAchievementsVariables` argument.
const ref = getMyAchievementsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyAchievementsRef(dataConnect, getMyAchievementsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userAchievements);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userAchievements);
});
```

## GetMyCreditReservations
You can execute the `GetMyCreditReservations` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyCreditReservations(vars?: GetMyCreditReservationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;

interface GetMyCreditReservationsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyCreditReservationsVariables): QueryRef<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
}
export const getMyCreditReservationsRef: GetMyCreditReservationsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyCreditReservations(dc: DataConnect, vars?: GetMyCreditReservationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;

interface GetMyCreditReservationsRef {
  ...
  (dc: DataConnect, vars?: GetMyCreditReservationsVariables): QueryRef<GetMyCreditReservationsData, GetMyCreditReservationsVariables>;
}
export const getMyCreditReservationsRef: GetMyCreditReservationsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyCreditReservationsRef:
```typescript
const name = getMyCreditReservationsRef.operationName;
console.log(name);
```

### Variables
The `GetMyCreditReservations` query has an optional argument of type `GetMyCreditReservationsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyCreditReservationsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyCreditReservations` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyCreditReservationsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyCreditReservationsData {
  aICreditReservations: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsReserved: number;
    status: ReservationStatus;
    billingCycleStart: TimestampString;
    billingCycleEnd: TimestampString;
    settledAt?: TimestampString | null;
    releasedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AICreditReservation_Key)[];
}
```
### Using `GetMyCreditReservations`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyCreditReservations, GetMyCreditReservationsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyCreditReservations` query has an optional argument of type `GetMyCreditReservationsVariables`:
const getMyCreditReservationsVars: GetMyCreditReservationsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyCreditReservations()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyCreditReservations(getMyCreditReservationsVars);
// Variables can be defined inline as well.
const { data } = await getMyCreditReservations({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyCreditReservationsVariables` argument.
const { data } = await getMyCreditReservations();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyCreditReservations(dataConnect, getMyCreditReservationsVars);

console.log(data.aICreditReservations);

// Or, you can use the `Promise` API.
getMyCreditReservations(getMyCreditReservationsVars).then((response) => {
  const data = response.data;
  console.log(data.aICreditReservations);
});
```

### Using `GetMyCreditReservations`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyCreditReservationsRef, GetMyCreditReservationsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyCreditReservations` query has an optional argument of type `GetMyCreditReservationsVariables`:
const getMyCreditReservationsVars: GetMyCreditReservationsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyCreditReservationsRef()` function to get a reference to the query.
const ref = getMyCreditReservationsRef(getMyCreditReservationsVars);
// Variables can be defined inline as well.
const ref = getMyCreditReservationsRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyCreditReservationsVariables` argument.
const ref = getMyCreditReservationsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyCreditReservationsRef(dataConnect, getMyCreditReservationsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.aICreditReservations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.aICreditReservations);
});
```

## GetMySubscription
You can execute the `GetMySubscription` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMySubscription(options?: ExecuteQueryOptions): QueryPromise<GetMySubscriptionData, undefined>;

interface GetMySubscriptionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMySubscriptionData, undefined>;
}
export const getMySubscriptionRef: GetMySubscriptionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMySubscription(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMySubscriptionData, undefined>;

interface GetMySubscriptionRef {
  ...
  (dc: DataConnect): QueryRef<GetMySubscriptionData, undefined>;
}
export const getMySubscriptionRef: GetMySubscriptionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMySubscriptionRef:
```typescript
const name = getMySubscriptionRef.operationName;
console.log(name);
```

### Variables
The `GetMySubscription` query has no variables.
### Return Type
Recall that executing the `GetMySubscription` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMySubscriptionData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMySubscriptionData {
  userSubscriptions: ({
    id: UUIDString;
    userId: string;
    tier: SubscriptionTier;
    monthlyCredits: number;
    extraCredits: number;
    renewsAt: TimestampString;
    version: number;
    pendingCredits: number;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserSubscription_Key)[];
}
```
### Using `GetMySubscription`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMySubscription } from '@smartstudy/dataconnect-client-generated';


// Call the `getMySubscription()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMySubscription();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMySubscription(dataConnect);

console.log(data.userSubscriptions);

// Or, you can use the `Promise` API.
getMySubscription().then((response) => {
  const data = response.data;
  console.log(data.userSubscriptions);
});
```

### Using `GetMySubscription`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMySubscriptionRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getMySubscriptionRef()` function to get a reference to the query.
const ref = getMySubscriptionRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMySubscriptionRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userSubscriptions);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userSubscriptions);
});
```

## GetAvailableAIModels
You can execute the `GetAvailableAIModels` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getAvailableAiModels(options?: ExecuteQueryOptions): QueryPromise<GetAvailableAiModelsData, undefined>;

interface GetAvailableAiModelsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetAvailableAiModelsData, undefined>;
}
export const getAvailableAiModelsRef: GetAvailableAiModelsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getAvailableAiModels(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetAvailableAiModelsData, undefined>;

interface GetAvailableAiModelsRef {
  ...
  (dc: DataConnect): QueryRef<GetAvailableAiModelsData, undefined>;
}
export const getAvailableAiModelsRef: GetAvailableAiModelsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getAvailableAiModelsRef:
```typescript
const name = getAvailableAiModelsRef.operationName;
console.log(name);
```

### Variables
The `GetAvailableAIModels` query has no variables.
### Return Type
Recall that executing the `GetAvailableAIModels` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetAvailableAiModelsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetAvailableAiModelsData {
  aIModelRegistries: ({
    id: string;
    provider: string;
    displayName: string;
    description: string;
    capability: string;
    creditCost: number;
    available: boolean;
    requiredTier: SubscriptionTier;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & AIModelRegistry_Key)[];
}
```
### Using `GetAvailableAIModels`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getAvailableAiModels } from '@smartstudy/dataconnect-client-generated';


// Call the `getAvailableAiModels()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getAvailableAiModels();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getAvailableAiModels(dataConnect);

console.log(data.aIModelRegistries);

// Or, you can use the `Promise` API.
getAvailableAiModels().then((response) => {
  const data = response.data;
  console.log(data.aIModelRegistries);
});
```

### Using `GetAvailableAIModels`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getAvailableAiModelsRef } from '@smartstudy/dataconnect-client-generated';


// Call the `getAvailableAiModelsRef()` function to get a reference to the query.
const ref = getAvailableAiModelsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getAvailableAiModelsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.aIModelRegistries);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.aIModelRegistries);
});
```

## GetMyAIUsageLogs
You can execute the `GetMyAIUsageLogs` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyAiUsageLogs(vars?: GetMyAiUsageLogsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;

interface GetMyAiUsageLogsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyAiUsageLogsVariables): QueryRef<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
}
export const getMyAiUsageLogsRef: GetMyAiUsageLogsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyAiUsageLogs(dc: DataConnect, vars?: GetMyAiUsageLogsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;

interface GetMyAiUsageLogsRef {
  ...
  (dc: DataConnect, vars?: GetMyAiUsageLogsVariables): QueryRef<GetMyAiUsageLogsData, GetMyAiUsageLogsVariables>;
}
export const getMyAiUsageLogsRef: GetMyAiUsageLogsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyAiUsageLogsRef:
```typescript
const name = getMyAiUsageLogsRef.operationName;
console.log(name);
```

### Variables
The `GetMyAIUsageLogs` query has an optional argument of type `GetMyAiUsageLogsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyAiUsageLogsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyAIUsageLogs` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyAiUsageLogsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyAiUsageLogsData {
  aIUsageLogs: ({
    id: UUIDString;
    userId: string;
    modelId: string;
    feature: string;
    creditsUsed: number;
    status: string;
    createdAt: TimestampString;
  } & AIUsageLog_Key)[];
}
```
### Using `GetMyAIUsageLogs`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyAiUsageLogs, GetMyAiUsageLogsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyAIUsageLogs` query has an optional argument of type `GetMyAiUsageLogsVariables`:
const getMyAiUsageLogsVars: GetMyAiUsageLogsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyAiUsageLogs()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyAiUsageLogs(getMyAiUsageLogsVars);
// Variables can be defined inline as well.
const { data } = await getMyAiUsageLogs({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyAiUsageLogsVariables` argument.
const { data } = await getMyAiUsageLogs();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyAiUsageLogs(dataConnect, getMyAiUsageLogsVars);

console.log(data.aIUsageLogs);

// Or, you can use the `Promise` API.
getMyAiUsageLogs(getMyAiUsageLogsVars).then((response) => {
  const data = response.data;
  console.log(data.aIUsageLogs);
});
```

### Using `GetMyAIUsageLogs`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyAiUsageLogsRef, GetMyAiUsageLogsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyAIUsageLogs` query has an optional argument of type `GetMyAiUsageLogsVariables`:
const getMyAiUsageLogsVars: GetMyAiUsageLogsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyAiUsageLogsRef()` function to get a reference to the query.
const ref = getMyAiUsageLogsRef(getMyAiUsageLogsVars);
// Variables can be defined inline as well.
const ref = getMyAiUsageLogsRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyAiUsageLogsVariables` argument.
const ref = getMyAiUsageLogsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyAiUsageLogsRef(dataConnect, getMyAiUsageLogsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.aIUsageLogs);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.aIUsageLogs);
});
```

## GetMyPayments
You can execute the `GetMyPayments` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyPayments(vars?: GetMyPaymentsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyPaymentsData, GetMyPaymentsVariables>;

interface GetMyPaymentsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyPaymentsVariables): QueryRef<GetMyPaymentsData, GetMyPaymentsVariables>;
}
export const getMyPaymentsRef: GetMyPaymentsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyPayments(dc: DataConnect, vars?: GetMyPaymentsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyPaymentsData, GetMyPaymentsVariables>;

interface GetMyPaymentsRef {
  ...
  (dc: DataConnect, vars?: GetMyPaymentsVariables): QueryRef<GetMyPaymentsData, GetMyPaymentsVariables>;
}
export const getMyPaymentsRef: GetMyPaymentsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyPaymentsRef:
```typescript
const name = getMyPaymentsRef.operationName;
console.log(name);
```

### Variables
The `GetMyPayments` query has an optional argument of type `GetMyPaymentsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyPaymentsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyPayments` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyPaymentsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyPaymentsData {
  payments: ({
    id: UUIDString;
    userId: string;
    amount: number;
    currency: string;
    type: PaymentType;
    tier?: SubscriptionTier | null;
    creditsPurchased?: number | null;
    status: PaymentStatus;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Payment_Key)[];
}
```
### Using `GetMyPayments`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyPayments, GetMyPaymentsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyPayments` query has an optional argument of type `GetMyPaymentsVariables`:
const getMyPaymentsVars: GetMyPaymentsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyPayments()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyPayments(getMyPaymentsVars);
// Variables can be defined inline as well.
const { data } = await getMyPayments({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyPaymentsVariables` argument.
const { data } = await getMyPayments();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyPayments(dataConnect, getMyPaymentsVars);

console.log(data.payments);

// Or, you can use the `Promise` API.
getMyPayments(getMyPaymentsVars).then((response) => {
  const data = response.data;
  console.log(data.payments);
});
```

### Using `GetMyPayments`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyPaymentsRef, GetMyPaymentsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyPayments` query has an optional argument of type `GetMyPaymentsVariables`:
const getMyPaymentsVars: GetMyPaymentsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyPaymentsRef()` function to get a reference to the query.
const ref = getMyPaymentsRef(getMyPaymentsVars);
// Variables can be defined inline as well.
const ref = getMyPaymentsRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyPaymentsVariables` argument.
const ref = getMyPaymentsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyPaymentsRef(dataConnect, getMyPaymentsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.payments);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.payments);
});
```

## GetMyReviewTopics
You can execute the `GetMyReviewTopics` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
getMyReviewTopics(vars?: GetMyReviewTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;

interface GetMyReviewTopicsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: GetMyReviewTopicsVariables): QueryRef<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
}
export const getMyReviewTopicsRef: GetMyReviewTopicsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyReviewTopics(dc: DataConnect, vars?: GetMyReviewTopicsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;

interface GetMyReviewTopicsRef {
  ...
  (dc: DataConnect, vars?: GetMyReviewTopicsVariables): QueryRef<GetMyReviewTopicsData, GetMyReviewTopicsVariables>;
}
export const getMyReviewTopicsRef: GetMyReviewTopicsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyReviewTopicsRef:
```typescript
const name = getMyReviewTopicsRef.operationName;
console.log(name);
```

### Variables
The `GetMyReviewTopics` query has an optional argument of type `GetMyReviewTopicsVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyReviewTopicsVariables {
  limit?: number | null;
  offset?: number | null;
}
```
### Return Type
Recall that executing the `GetMyReviewTopics` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyReviewTopicsData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyReviewTopicsData {
  topics: ({
    id: UUIDString;
    subjectId: UUIDString;
    name: string;
    confidence: number;
    status: TopicStatus;
    reviewStage: number;
    lastReviewedAt?: TimestampString | null;
    nextReviewAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    subject: {
      name: string;
    };
  } & Topic_Key)[];
}
```
### Using `GetMyReviewTopics`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyReviewTopics, GetMyReviewTopicsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyReviewTopics` query has an optional argument of type `GetMyReviewTopicsVariables`:
const getMyReviewTopicsVars: GetMyReviewTopicsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyReviewTopics()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyReviewTopics(getMyReviewTopicsVars);
// Variables can be defined inline as well.
const { data } = await getMyReviewTopics({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyReviewTopicsVariables` argument.
const { data } = await getMyReviewTopics();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyReviewTopics(dataConnect, getMyReviewTopicsVars);

console.log(data.topics);

// Or, you can use the `Promise` API.
getMyReviewTopics(getMyReviewTopicsVars).then((response) => {
  const data = response.data;
  console.log(data.topics);
});
```

### Using `GetMyReviewTopics`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyReviewTopicsRef, GetMyReviewTopicsVariables } from '@smartstudy/dataconnect-client-generated';

// The `GetMyReviewTopics` query has an optional argument of type `GetMyReviewTopicsVariables`:
const getMyReviewTopicsVars: GetMyReviewTopicsVariables = {
  limit: ..., // optional
  offset: ..., // optional
};

// Call the `getMyReviewTopicsRef()` function to get a reference to the query.
const ref = getMyReviewTopicsRef(getMyReviewTopicsVars);
// Variables can be defined inline as well.
const ref = getMyReviewTopicsRef({ limit: ..., offset: ..., });
// Since all variables are optional for this query, you can omit the `GetMyReviewTopicsVariables` argument.
const ref = getMyReviewTopicsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyReviewTopicsRef(dataConnect, getMyReviewTopicsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.topics);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.topics);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## CreateMyProfile
You can execute the `CreateMyProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyProfile(vars: CreateMyProfileVariables): MutationPromise<CreateMyProfileData, CreateMyProfileVariables>;

interface CreateMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyProfileVariables): MutationRef<CreateMyProfileData, CreateMyProfileVariables>;
}
export const createMyProfileRef: CreateMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyProfile(dc: DataConnect, vars: CreateMyProfileVariables): MutationPromise<CreateMyProfileData, CreateMyProfileVariables>;

interface CreateMyProfileRef {
  ...
  (dc: DataConnect, vars: CreateMyProfileVariables): MutationRef<CreateMyProfileData, CreateMyProfileVariables>;
}
export const createMyProfileRef: CreateMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyProfileRef:
```typescript
const name = createMyProfileRef.operationName;
console.log(name);
```

### Variables
The `CreateMyProfile` mutation requires an argument of type `CreateMyProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyProfileVariables {
  userId: string;
  name: string;
  university: string;
}
```
### Return Type
Recall that executing the `CreateMyProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyProfileData {
  profile_insert: Profile_Key;
}
```
### Using `CreateMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyProfile, CreateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyProfile` mutation requires an argument of type `CreateMyProfileVariables`:
const createMyProfileVars: CreateMyProfileVariables = {
  userId: ..., 
  name: ..., 
  university: ..., 
};

// Call the `createMyProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyProfile(createMyProfileVars);
// Variables can be defined inline as well.
const { data } = await createMyProfile({ userId: ..., name: ..., university: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyProfile(dataConnect, createMyProfileVars);

console.log(data.profile_insert);

// Or, you can use the `Promise` API.
createMyProfile(createMyProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile_insert);
});
```

### Using `CreateMyProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyProfileRef, CreateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyProfile` mutation requires an argument of type `CreateMyProfileVariables`:
const createMyProfileVars: CreateMyProfileVariables = {
  userId: ..., 
  name: ..., 
  university: ..., 
};

// Call the `createMyProfileRef()` function to get a reference to the mutation.
const ref = createMyProfileRef(createMyProfileVars);
// Variables can be defined inline as well.
const ref = createMyProfileRef({ userId: ..., name: ..., university: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyProfileRef(dataConnect, createMyProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_insert);
});
```

## CreateMySubject
You can execute the `CreateMySubject` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMySubject(vars: CreateMySubjectVariables): MutationPromise<CreateMySubjectData, CreateMySubjectVariables>;

interface CreateMySubjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMySubjectVariables): MutationRef<CreateMySubjectData, CreateMySubjectVariables>;
}
export const createMySubjectRef: CreateMySubjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMySubject(dc: DataConnect, vars: CreateMySubjectVariables): MutationPromise<CreateMySubjectData, CreateMySubjectVariables>;

interface CreateMySubjectRef {
  ...
  (dc: DataConnect, vars: CreateMySubjectVariables): MutationRef<CreateMySubjectData, CreateMySubjectVariables>;
}
export const createMySubjectRef: CreateMySubjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMySubjectRef:
```typescript
const name = createMySubjectRef.operationName;
console.log(name);
```

### Variables
The `CreateMySubject` mutation requires an argument of type `CreateMySubjectVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMySubjectVariables {
  name: string;
  examDate: TimestampString;
}
```
### Return Type
Recall that executing the `CreateMySubject` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMySubjectData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMySubjectData {
  subject_insert: Subject_Key;
}
```
### Using `CreateMySubject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMySubject, CreateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMySubject` mutation requires an argument of type `CreateMySubjectVariables`:
const createMySubjectVars: CreateMySubjectVariables = {
  name: ..., 
  examDate: ..., 
};

// Call the `createMySubject()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMySubject(createMySubjectVars);
// Variables can be defined inline as well.
const { data } = await createMySubject({ name: ..., examDate: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMySubject(dataConnect, createMySubjectVars);

console.log(data.subject_insert);

// Or, you can use the `Promise` API.
createMySubject(createMySubjectVars).then((response) => {
  const data = response.data;
  console.log(data.subject_insert);
});
```

### Using `CreateMySubject`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMySubjectRef, CreateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMySubject` mutation requires an argument of type `CreateMySubjectVariables`:
const createMySubjectVars: CreateMySubjectVariables = {
  name: ..., 
  examDate: ..., 
};

// Call the `createMySubjectRef()` function to get a reference to the mutation.
const ref = createMySubjectRef(createMySubjectVars);
// Variables can be defined inline as well.
const ref = createMySubjectRef({ name: ..., examDate: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMySubjectRef(dataConnect, createMySubjectVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.subject_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.subject_insert);
});
```

## UpdateMySubject
You can execute the `UpdateMySubject` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMySubject(vars: UpdateMySubjectVariables): MutationPromise<UpdateMySubjectData, UpdateMySubjectVariables>;

interface UpdateMySubjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMySubjectVariables): MutationRef<UpdateMySubjectData, UpdateMySubjectVariables>;
}
export const updateMySubjectRef: UpdateMySubjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMySubject(dc: DataConnect, vars: UpdateMySubjectVariables): MutationPromise<UpdateMySubjectData, UpdateMySubjectVariables>;

interface UpdateMySubjectRef {
  ...
  (dc: DataConnect, vars: UpdateMySubjectVariables): MutationRef<UpdateMySubjectData, UpdateMySubjectVariables>;
}
export const updateMySubjectRef: UpdateMySubjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMySubjectRef:
```typescript
const name = updateMySubjectRef.operationName;
console.log(name);
```

### Variables
The `UpdateMySubject` mutation requires an argument of type `UpdateMySubjectVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMySubjectVariables {
  id: UUIDString;
  name: string;
  examDate: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateMySubject` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMySubjectData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMySubjectData {
  subject_update?: Subject_Key | null;
}
```
### Using `UpdateMySubject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMySubject, UpdateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMySubject` mutation requires an argument of type `UpdateMySubjectVariables`:
const updateMySubjectVars: UpdateMySubjectVariables = {
  id: ..., 
  name: ..., 
  examDate: ..., 
};

// Call the `updateMySubject()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMySubject(updateMySubjectVars);
// Variables can be defined inline as well.
const { data } = await updateMySubject({ id: ..., name: ..., examDate: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMySubject(dataConnect, updateMySubjectVars);

console.log(data.subject_update);

// Or, you can use the `Promise` API.
updateMySubject(updateMySubjectVars).then((response) => {
  const data = response.data;
  console.log(data.subject_update);
});
```

### Using `UpdateMySubject`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMySubjectRef, UpdateMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMySubject` mutation requires an argument of type `UpdateMySubjectVariables`:
const updateMySubjectVars: UpdateMySubjectVariables = {
  id: ..., 
  name: ..., 
  examDate: ..., 
};

// Call the `updateMySubjectRef()` function to get a reference to the mutation.
const ref = updateMySubjectRef(updateMySubjectVars);
// Variables can be defined inline as well.
const ref = updateMySubjectRef({ id: ..., name: ..., examDate: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMySubjectRef(dataConnect, updateMySubjectVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.subject_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.subject_update);
});
```

## DeleteMySubject
You can execute the `DeleteMySubject` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMySubject(vars: DeleteMySubjectVariables): MutationPromise<DeleteMySubjectData, DeleteMySubjectVariables>;

interface DeleteMySubjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMySubjectVariables): MutationRef<DeleteMySubjectData, DeleteMySubjectVariables>;
}
export const deleteMySubjectRef: DeleteMySubjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMySubject(dc: DataConnect, vars: DeleteMySubjectVariables): MutationPromise<DeleteMySubjectData, DeleteMySubjectVariables>;

interface DeleteMySubjectRef {
  ...
  (dc: DataConnect, vars: DeleteMySubjectVariables): MutationRef<DeleteMySubjectData, DeleteMySubjectVariables>;
}
export const deleteMySubjectRef: DeleteMySubjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMySubjectRef:
```typescript
const name = deleteMySubjectRef.operationName;
console.log(name);
```

### Variables
The `DeleteMySubject` mutation requires an argument of type `DeleteMySubjectVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMySubjectVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMySubject` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMySubjectData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMySubjectData {
  subject_delete?: Subject_Key | null;
}
```
### Using `DeleteMySubject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMySubject, DeleteMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMySubject` mutation requires an argument of type `DeleteMySubjectVariables`:
const deleteMySubjectVars: DeleteMySubjectVariables = {
  id: ..., 
};

// Call the `deleteMySubject()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMySubject(deleteMySubjectVars);
// Variables can be defined inline as well.
const { data } = await deleteMySubject({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMySubject(dataConnect, deleteMySubjectVars);

console.log(data.subject_delete);

// Or, you can use the `Promise` API.
deleteMySubject(deleteMySubjectVars).then((response) => {
  const data = response.data;
  console.log(data.subject_delete);
});
```

### Using `DeleteMySubject`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMySubjectRef, DeleteMySubjectVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMySubject` mutation requires an argument of type `DeleteMySubjectVariables`:
const deleteMySubjectVars: DeleteMySubjectVariables = {
  id: ..., 
};

// Call the `deleteMySubjectRef()` function to get a reference to the mutation.
const ref = deleteMySubjectRef(deleteMySubjectVars);
// Variables can be defined inline as well.
const ref = deleteMySubjectRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMySubjectRef(dataConnect, deleteMySubjectVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.subject_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.subject_delete);
});
```

## CreateMyTopic
You can execute the `CreateMyTopic` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyTopic(vars: CreateMyTopicVariables): MutationPromise<CreateMyTopicData, CreateMyTopicVariables>;

interface CreateMyTopicRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyTopicVariables): MutationRef<CreateMyTopicData, CreateMyTopicVariables>;
}
export const createMyTopicRef: CreateMyTopicRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyTopic(dc: DataConnect, vars: CreateMyTopicVariables): MutationPromise<CreateMyTopicData, CreateMyTopicVariables>;

interface CreateMyTopicRef {
  ...
  (dc: DataConnect, vars: CreateMyTopicVariables): MutationRef<CreateMyTopicData, CreateMyTopicVariables>;
}
export const createMyTopicRef: CreateMyTopicRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyTopicRef:
```typescript
const name = createMyTopicRef.operationName;
console.log(name);
```

### Variables
The `CreateMyTopic` mutation requires an argument of type `CreateMyTopicVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyTopicVariables {
  subjectId: UUIDString;
  name: string;
  confidence: number;
  status: TopicStatus;
}
```
### Return Type
Recall that executing the `CreateMyTopic` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyTopicData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyTopicData {
  topic_insert: Topic_Key;
}
```
### Using `CreateMyTopic`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyTopic, CreateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyTopic` mutation requires an argument of type `CreateMyTopicVariables`:
const createMyTopicVars: CreateMyTopicVariables = {
  subjectId: ..., 
  name: ..., 
  confidence: ..., 
  status: ..., 
};

// Call the `createMyTopic()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyTopic(createMyTopicVars);
// Variables can be defined inline as well.
const { data } = await createMyTopic({ subjectId: ..., name: ..., confidence: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyTopic(dataConnect, createMyTopicVars);

console.log(data.topic_insert);

// Or, you can use the `Promise` API.
createMyTopic(createMyTopicVars).then((response) => {
  const data = response.data;
  console.log(data.topic_insert);
});
```

### Using `CreateMyTopic`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyTopicRef, CreateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyTopic` mutation requires an argument of type `CreateMyTopicVariables`:
const createMyTopicVars: CreateMyTopicVariables = {
  subjectId: ..., 
  name: ..., 
  confidence: ..., 
  status: ..., 
};

// Call the `createMyTopicRef()` function to get a reference to the mutation.
const ref = createMyTopicRef(createMyTopicVars);
// Variables can be defined inline as well.
const ref = createMyTopicRef({ subjectId: ..., name: ..., confidence: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyTopicRef(dataConnect, createMyTopicVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.topic_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.topic_insert);
});
```

## UpdateMyTopic
You can execute the `UpdateMyTopic` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyTopic(vars: UpdateMyTopicVariables): MutationPromise<UpdateMyTopicData, UpdateMyTopicVariables>;

interface UpdateMyTopicRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyTopicVariables): MutationRef<UpdateMyTopicData, UpdateMyTopicVariables>;
}
export const updateMyTopicRef: UpdateMyTopicRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyTopic(dc: DataConnect, vars: UpdateMyTopicVariables): MutationPromise<UpdateMyTopicData, UpdateMyTopicVariables>;

interface UpdateMyTopicRef {
  ...
  (dc: DataConnect, vars: UpdateMyTopicVariables): MutationRef<UpdateMyTopicData, UpdateMyTopicVariables>;
}
export const updateMyTopicRef: UpdateMyTopicRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyTopicRef:
```typescript
const name = updateMyTopicRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyTopic` mutation requires an argument of type `UpdateMyTopicVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyTopicVariables {
  id: UUIDString;
  confidence: number;
  status: TopicStatus;
}
```
### Return Type
Recall that executing the `UpdateMyTopic` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyTopicData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyTopicData {
  topic_update?: Topic_Key | null;
}
```
### Using `UpdateMyTopic`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyTopic, UpdateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyTopic` mutation requires an argument of type `UpdateMyTopicVariables`:
const updateMyTopicVars: UpdateMyTopicVariables = {
  id: ..., 
  confidence: ..., 
  status: ..., 
};

// Call the `updateMyTopic()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyTopic(updateMyTopicVars);
// Variables can be defined inline as well.
const { data } = await updateMyTopic({ id: ..., confidence: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyTopic(dataConnect, updateMyTopicVars);

console.log(data.topic_update);

// Or, you can use the `Promise` API.
updateMyTopic(updateMyTopicVars).then((response) => {
  const data = response.data;
  console.log(data.topic_update);
});
```

### Using `UpdateMyTopic`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyTopicRef, UpdateMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyTopic` mutation requires an argument of type `UpdateMyTopicVariables`:
const updateMyTopicVars: UpdateMyTopicVariables = {
  id: ..., 
  confidence: ..., 
  status: ..., 
};

// Call the `updateMyTopicRef()` function to get a reference to the mutation.
const ref = updateMyTopicRef(updateMyTopicVars);
// Variables can be defined inline as well.
const ref = updateMyTopicRef({ id: ..., confidence: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyTopicRef(dataConnect, updateMyTopicVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.topic_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.topic_update);
});
```

## DeleteMyTopic
You can execute the `DeleteMyTopic` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyTopic(vars: DeleteMyTopicVariables): MutationPromise<DeleteMyTopicData, DeleteMyTopicVariables>;

interface DeleteMyTopicRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyTopicVariables): MutationRef<DeleteMyTopicData, DeleteMyTopicVariables>;
}
export const deleteMyTopicRef: DeleteMyTopicRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyTopic(dc: DataConnect, vars: DeleteMyTopicVariables): MutationPromise<DeleteMyTopicData, DeleteMyTopicVariables>;

interface DeleteMyTopicRef {
  ...
  (dc: DataConnect, vars: DeleteMyTopicVariables): MutationRef<DeleteMyTopicData, DeleteMyTopicVariables>;
}
export const deleteMyTopicRef: DeleteMyTopicRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyTopicRef:
```typescript
const name = deleteMyTopicRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyTopic` mutation requires an argument of type `DeleteMyTopicVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyTopicVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyTopic` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyTopicData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyTopicData {
  topic_delete?: Topic_Key | null;
}
```
### Using `DeleteMyTopic`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyTopic, DeleteMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyTopic` mutation requires an argument of type `DeleteMyTopicVariables`:
const deleteMyTopicVars: DeleteMyTopicVariables = {
  id: ..., 
};

// Call the `deleteMyTopic()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyTopic(deleteMyTopicVars);
// Variables can be defined inline as well.
const { data } = await deleteMyTopic({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyTopic(dataConnect, deleteMyTopicVars);

console.log(data.topic_delete);

// Or, you can use the `Promise` API.
deleteMyTopic(deleteMyTopicVars).then((response) => {
  const data = response.data;
  console.log(data.topic_delete);
});
```

### Using `DeleteMyTopic`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyTopicRef, DeleteMyTopicVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyTopic` mutation requires an argument of type `DeleteMyTopicVariables`:
const deleteMyTopicVars: DeleteMyTopicVariables = {
  id: ..., 
};

// Call the `deleteMyTopicRef()` function to get a reference to the mutation.
const ref = deleteMyTopicRef(deleteMyTopicVars);
// Variables can be defined inline as well.
const ref = deleteMyTopicRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyTopicRef(dataConnect, deleteMyTopicVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.topic_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.topic_delete);
});
```

## CreateMyNote
You can execute the `CreateMyNote` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyNote(vars: CreateMyNoteVariables): MutationPromise<CreateMyNoteData, CreateMyNoteVariables>;

interface CreateMyNoteRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyNoteVariables): MutationRef<CreateMyNoteData, CreateMyNoteVariables>;
}
export const createMyNoteRef: CreateMyNoteRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyNote(dc: DataConnect, vars: CreateMyNoteVariables): MutationPromise<CreateMyNoteData, CreateMyNoteVariables>;

interface CreateMyNoteRef {
  ...
  (dc: DataConnect, vars: CreateMyNoteVariables): MutationRef<CreateMyNoteData, CreateMyNoteVariables>;
}
export const createMyNoteRef: CreateMyNoteRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyNoteRef:
```typescript
const name = createMyNoteRef.operationName;
console.log(name);
```

### Variables
The `CreateMyNote` mutation requires an argument of type `CreateMyNoteVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyNoteVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
}
```
### Return Type
Recall that executing the `CreateMyNote` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyNoteData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyNoteData {
  note_insert: Note_Key;
}
```
### Using `CreateMyNote`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyNote, CreateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyNote` mutation requires an argument of type `CreateMyNoteVariables`:
const createMyNoteVars: CreateMyNoteVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  content: ..., 
};

// Call the `createMyNote()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyNote(createMyNoteVars);
// Variables can be defined inline as well.
const { data } = await createMyNote({ subjectId: ..., topicId: ..., title: ..., content: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyNote(dataConnect, createMyNoteVars);

console.log(data.note_insert);

// Or, you can use the `Promise` API.
createMyNote(createMyNoteVars).then((response) => {
  const data = response.data;
  console.log(data.note_insert);
});
```

### Using `CreateMyNote`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyNoteRef, CreateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyNote` mutation requires an argument of type `CreateMyNoteVariables`:
const createMyNoteVars: CreateMyNoteVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  content: ..., 
};

// Call the `createMyNoteRef()` function to get a reference to the mutation.
const ref = createMyNoteRef(createMyNoteVars);
// Variables can be defined inline as well.
const ref = createMyNoteRef({ subjectId: ..., topicId: ..., title: ..., content: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyNoteRef(dataConnect, createMyNoteVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.note_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.note_insert);
});
```

## UpdateMyNote
You can execute the `UpdateMyNote` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyNote(vars: UpdateMyNoteVariables): MutationPromise<UpdateMyNoteData, UpdateMyNoteVariables>;

interface UpdateMyNoteRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyNoteVariables): MutationRef<UpdateMyNoteData, UpdateMyNoteVariables>;
}
export const updateMyNoteRef: UpdateMyNoteRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyNote(dc: DataConnect, vars: UpdateMyNoteVariables): MutationPromise<UpdateMyNoteData, UpdateMyNoteVariables>;

interface UpdateMyNoteRef {
  ...
  (dc: DataConnect, vars: UpdateMyNoteVariables): MutationRef<UpdateMyNoteData, UpdateMyNoteVariables>;
}
export const updateMyNoteRef: UpdateMyNoteRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyNoteRef:
```typescript
const name = updateMyNoteRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyNote` mutation requires an argument of type `UpdateMyNoteVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyNoteVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  content: string;
  summary?: string | null;
  keyConcepts?: string | null;
}
```
### Return Type
Recall that executing the `UpdateMyNote` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyNoteData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyNoteData {
  note_update?: Note_Key | null;
}
```
### Using `UpdateMyNote`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyNote, UpdateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyNote` mutation requires an argument of type `UpdateMyNoteVariables`:
const updateMyNoteVars: UpdateMyNoteVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  content: ..., 
  summary: ..., // optional
  keyConcepts: ..., // optional
};

// Call the `updateMyNote()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyNote(updateMyNoteVars);
// Variables can be defined inline as well.
const { data } = await updateMyNote({ id: ..., subjectId: ..., topicId: ..., title: ..., content: ..., summary: ..., keyConcepts: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyNote(dataConnect, updateMyNoteVars);

console.log(data.note_update);

// Or, you can use the `Promise` API.
updateMyNote(updateMyNoteVars).then((response) => {
  const data = response.data;
  console.log(data.note_update);
});
```

### Using `UpdateMyNote`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyNoteRef, UpdateMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyNote` mutation requires an argument of type `UpdateMyNoteVariables`:
const updateMyNoteVars: UpdateMyNoteVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  content: ..., 
  summary: ..., // optional
  keyConcepts: ..., // optional
};

// Call the `updateMyNoteRef()` function to get a reference to the mutation.
const ref = updateMyNoteRef(updateMyNoteVars);
// Variables can be defined inline as well.
const ref = updateMyNoteRef({ id: ..., subjectId: ..., topicId: ..., title: ..., content: ..., summary: ..., keyConcepts: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyNoteRef(dataConnect, updateMyNoteVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.note_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.note_update);
});
```

## DeleteMyNote
You can execute the `DeleteMyNote` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyNote(vars: DeleteMyNoteVariables): MutationPromise<DeleteMyNoteData, DeleteMyNoteVariables>;

interface DeleteMyNoteRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyNoteVariables): MutationRef<DeleteMyNoteData, DeleteMyNoteVariables>;
}
export const deleteMyNoteRef: DeleteMyNoteRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyNote(dc: DataConnect, vars: DeleteMyNoteVariables): MutationPromise<DeleteMyNoteData, DeleteMyNoteVariables>;

interface DeleteMyNoteRef {
  ...
  (dc: DataConnect, vars: DeleteMyNoteVariables): MutationRef<DeleteMyNoteData, DeleteMyNoteVariables>;
}
export const deleteMyNoteRef: DeleteMyNoteRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyNoteRef:
```typescript
const name = deleteMyNoteRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyNote` mutation requires an argument of type `DeleteMyNoteVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyNoteVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyNote` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyNoteData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyNoteData {
  note_delete?: Note_Key | null;
}
```
### Using `DeleteMyNote`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyNote, DeleteMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyNote` mutation requires an argument of type `DeleteMyNoteVariables`:
const deleteMyNoteVars: DeleteMyNoteVariables = {
  id: ..., 
};

// Call the `deleteMyNote()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyNote(deleteMyNoteVars);
// Variables can be defined inline as well.
const { data } = await deleteMyNote({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyNote(dataConnect, deleteMyNoteVars);

console.log(data.note_delete);

// Or, you can use the `Promise` API.
deleteMyNote(deleteMyNoteVars).then((response) => {
  const data = response.data;
  console.log(data.note_delete);
});
```

### Using `DeleteMyNote`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyNoteRef, DeleteMyNoteVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyNote` mutation requires an argument of type `DeleteMyNoteVariables`:
const deleteMyNoteVars: DeleteMyNoteVariables = {
  id: ..., 
};

// Call the `deleteMyNoteRef()` function to get a reference to the mutation.
const ref = deleteMyNoteRef(deleteMyNoteVars);
// Variables can be defined inline as well.
const ref = deleteMyNoteRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyNoteRef(dataConnect, deleteMyNoteVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.note_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.note_delete);
});
```

## CreateMyStudyPreference
You can execute the `CreateMyStudyPreference` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyStudyPreference(vars: CreateMyStudyPreferenceVariables): MutationPromise<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;

interface CreateMyStudyPreferenceRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyPreferenceVariables): MutationRef<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
}
export const createMyStudyPreferenceRef: CreateMyStudyPreferenceRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyStudyPreference(dc: DataConnect, vars: CreateMyStudyPreferenceVariables): MutationPromise<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;

interface CreateMyStudyPreferenceRef {
  ...
  (dc: DataConnect, vars: CreateMyStudyPreferenceVariables): MutationRef<CreateMyStudyPreferenceData, CreateMyStudyPreferenceVariables>;
}
export const createMyStudyPreferenceRef: CreateMyStudyPreferenceRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyStudyPreferenceRef:
```typescript
const name = createMyStudyPreferenceRef.operationName;
console.log(name);
```

### Variables
The `CreateMyStudyPreference` mutation requires an argument of type `CreateMyStudyPreferenceVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}
```
### Return Type
Recall that executing the `CreateMyStudyPreference` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyStudyPreferenceData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyStudyPreferenceData {
  studyPreference_insert: StudyPreference_Key;
}
```
### Using `CreateMyStudyPreference`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyStudyPreference, CreateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyPreference` mutation requires an argument of type `CreateMyStudyPreferenceVariables`:
const createMyStudyPreferenceVars: CreateMyStudyPreferenceVariables = {
  weekdayMinutes: ..., 
  weekendMinutes: ..., 
  preferredPeriod: ..., 
};

// Call the `createMyStudyPreference()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyStudyPreference(createMyStudyPreferenceVars);
// Variables can be defined inline as well.
const { data } = await createMyStudyPreference({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyStudyPreference(dataConnect, createMyStudyPreferenceVars);

console.log(data.studyPreference_insert);

// Or, you can use the `Promise` API.
createMyStudyPreference(createMyStudyPreferenceVars).then((response) => {
  const data = response.data;
  console.log(data.studyPreference_insert);
});
```

### Using `CreateMyStudyPreference`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyStudyPreferenceRef, CreateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyPreference` mutation requires an argument of type `CreateMyStudyPreferenceVariables`:
const createMyStudyPreferenceVars: CreateMyStudyPreferenceVariables = {
  weekdayMinutes: ..., 
  weekendMinutes: ..., 
  preferredPeriod: ..., 
};

// Call the `createMyStudyPreferenceRef()` function to get a reference to the mutation.
const ref = createMyStudyPreferenceRef(createMyStudyPreferenceVars);
// Variables can be defined inline as well.
const ref = createMyStudyPreferenceRef({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyStudyPreferenceRef(dataConnect, createMyStudyPreferenceVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyPreference_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPreference_insert);
});
```

## UpdateMyStudyPreference
You can execute the `UpdateMyStudyPreference` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyStudyPreference(vars: UpdateMyStudyPreferenceVariables): MutationPromise<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;

interface UpdateMyStudyPreferenceRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyPreferenceVariables): MutationRef<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
}
export const updateMyStudyPreferenceRef: UpdateMyStudyPreferenceRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyStudyPreference(dc: DataConnect, vars: UpdateMyStudyPreferenceVariables): MutationPromise<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;

interface UpdateMyStudyPreferenceRef {
  ...
  (dc: DataConnect, vars: UpdateMyStudyPreferenceVariables): MutationRef<UpdateMyStudyPreferenceData, UpdateMyStudyPreferenceVariables>;
}
export const updateMyStudyPreferenceRef: UpdateMyStudyPreferenceRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyStudyPreferenceRef:
```typescript
const name = updateMyStudyPreferenceRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyStudyPreference` mutation requires an argument of type `UpdateMyStudyPreferenceVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyStudyPreferenceVariables {
  weekdayMinutes: number;
  weekendMinutes: number;
  preferredPeriod: PreferredStudyPeriod;
}
```
### Return Type
Recall that executing the `UpdateMyStudyPreference` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyStudyPreferenceData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyStudyPreferenceData {
  studyPreference_update?: StudyPreference_Key | null;
}
```
### Using `UpdateMyStudyPreference`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyPreference, UpdateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyPreference` mutation requires an argument of type `UpdateMyStudyPreferenceVariables`:
const updateMyStudyPreferenceVars: UpdateMyStudyPreferenceVariables = {
  weekdayMinutes: ..., 
  weekendMinutes: ..., 
  preferredPeriod: ..., 
};

// Call the `updateMyStudyPreference()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyStudyPreference(updateMyStudyPreferenceVars);
// Variables can be defined inline as well.
const { data } = await updateMyStudyPreference({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyStudyPreference(dataConnect, updateMyStudyPreferenceVars);

console.log(data.studyPreference_update);

// Or, you can use the `Promise` API.
updateMyStudyPreference(updateMyStudyPreferenceVars).then((response) => {
  const data = response.data;
  console.log(data.studyPreference_update);
});
```

### Using `UpdateMyStudyPreference`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyPreferenceRef, UpdateMyStudyPreferenceVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyPreference` mutation requires an argument of type `UpdateMyStudyPreferenceVariables`:
const updateMyStudyPreferenceVars: UpdateMyStudyPreferenceVariables = {
  weekdayMinutes: ..., 
  weekendMinutes: ..., 
  preferredPeriod: ..., 
};

// Call the `updateMyStudyPreferenceRef()` function to get a reference to the mutation.
const ref = updateMyStudyPreferenceRef(updateMyStudyPreferenceVars);
// Variables can be defined inline as well.
const ref = updateMyStudyPreferenceRef({ weekdayMinutes: ..., weekendMinutes: ..., preferredPeriod: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyStudyPreferenceRef(dataConnect, updateMyStudyPreferenceVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyPreference_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPreference_update);
});
```

## UpdateMyProfile
You can execute the `UpdateMyProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyProfile(vars: UpdateMyProfileVariables): MutationPromise<UpdateMyProfileData, UpdateMyProfileVariables>;

interface UpdateMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyProfileVariables): MutationRef<UpdateMyProfileData, UpdateMyProfileVariables>;
}
export const updateMyProfileRef: UpdateMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyProfile(dc: DataConnect, vars: UpdateMyProfileVariables): MutationPromise<UpdateMyProfileData, UpdateMyProfileVariables>;

interface UpdateMyProfileRef {
  ...
  (dc: DataConnect, vars: UpdateMyProfileVariables): MutationRef<UpdateMyProfileData, UpdateMyProfileVariables>;
}
export const updateMyProfileRef: UpdateMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyProfileRef:
```typescript
const name = updateMyProfileRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyProfile` mutation requires an argument of type `UpdateMyProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyProfileVariables {
  name: string;
  university: string;
  onboardingCompleted: boolean;
}
```
### Return Type
Recall that executing the `UpdateMyProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyProfileData {
  profile_update?: Profile_Key | null;
}
```
### Using `UpdateMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyProfile, UpdateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyProfile` mutation requires an argument of type `UpdateMyProfileVariables`:
const updateMyProfileVars: UpdateMyProfileVariables = {
  name: ..., 
  university: ..., 
  onboardingCompleted: ..., 
};

// Call the `updateMyProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyProfile(updateMyProfileVars);
// Variables can be defined inline as well.
const { data } = await updateMyProfile({ name: ..., university: ..., onboardingCompleted: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyProfile(dataConnect, updateMyProfileVars);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
updateMyProfile(updateMyProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

### Using `UpdateMyProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyProfileRef, UpdateMyProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyProfile` mutation requires an argument of type `UpdateMyProfileVariables`:
const updateMyProfileVars: UpdateMyProfileVariables = {
  name: ..., 
  university: ..., 
  onboardingCompleted: ..., 
};

// Call the `updateMyProfileRef()` function to get a reference to the mutation.
const ref = updateMyProfileRef(updateMyProfileVars);
// Variables can be defined inline as well.
const ref = updateMyProfileRef({ name: ..., university: ..., onboardingCompleted: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyProfileRef(dataConnect, updateMyProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

## CreateMyStudyPlan
You can execute the `CreateMyStudyPlan` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyStudyPlan(vars: CreateMyStudyPlanVariables): MutationPromise<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;

interface CreateMyStudyPlanRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyPlanVariables): MutationRef<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
}
export const createMyStudyPlanRef: CreateMyStudyPlanRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyStudyPlan(dc: DataConnect, vars: CreateMyStudyPlanVariables): MutationPromise<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;

interface CreateMyStudyPlanRef {
  ...
  (dc: DataConnect, vars: CreateMyStudyPlanVariables): MutationRef<CreateMyStudyPlanData, CreateMyStudyPlanVariables>;
}
export const createMyStudyPlanRef: CreateMyStudyPlanRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyStudyPlanRef:
```typescript
const name = createMyStudyPlanRef.operationName;
console.log(name);
```

### Variables
The `CreateMyStudyPlan` mutation requires an argument of type `CreateMyStudyPlanVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyStudyPlanVariables {
  version: number;
  summary?: string | null;
}
```
### Return Type
Recall that executing the `CreateMyStudyPlan` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyStudyPlanData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
  studyPlan_insert: StudyPlan_Key;
}
```
### Using `CreateMyStudyPlan`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyStudyPlan, CreateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyPlan` mutation requires an argument of type `CreateMyStudyPlanVariables`:
const createMyStudyPlanVars: CreateMyStudyPlanVariables = {
  version: ..., 
  summary: ..., // optional
};

// Call the `createMyStudyPlan()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyStudyPlan(createMyStudyPlanVars);
// Variables can be defined inline as well.
const { data } = await createMyStudyPlan({ version: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyStudyPlan(dataConnect, createMyStudyPlanVars);

console.log(data.studyPlan_update);
console.log(data.studyPlan_insert);

// Or, you can use the `Promise` API.
createMyStudyPlan(createMyStudyPlanVars).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_update);
  console.log(data.studyPlan_insert);
});
```

### Using `CreateMyStudyPlan`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyStudyPlanRef, CreateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyPlan` mutation requires an argument of type `CreateMyStudyPlanVariables`:
const createMyStudyPlanVars: CreateMyStudyPlanVariables = {
  version: ..., 
  summary: ..., // optional
};

// Call the `createMyStudyPlanRef()` function to get a reference to the mutation.
const ref = createMyStudyPlanRef(createMyStudyPlanVars);
// Variables can be defined inline as well.
const ref = createMyStudyPlanRef({ version: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyStudyPlanRef(dataConnect, createMyStudyPlanVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyPlan_update);
console.log(data.studyPlan_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_update);
  console.log(data.studyPlan_insert);
});
```

## UpdateMyStudyPlan
You can execute the `UpdateMyStudyPlan` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyStudyPlan(vars: UpdateMyStudyPlanVariables): MutationPromise<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;

interface UpdateMyStudyPlanRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyPlanVariables): MutationRef<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
}
export const updateMyStudyPlanRef: UpdateMyStudyPlanRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyStudyPlan(dc: DataConnect, vars: UpdateMyStudyPlanVariables): MutationPromise<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;

interface UpdateMyStudyPlanRef {
  ...
  (dc: DataConnect, vars: UpdateMyStudyPlanVariables): MutationRef<UpdateMyStudyPlanData, UpdateMyStudyPlanVariables>;
}
export const updateMyStudyPlanRef: UpdateMyStudyPlanRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyStudyPlanRef:
```typescript
const name = updateMyStudyPlanRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyStudyPlan` mutation requires an argument of type `UpdateMyStudyPlanVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyStudyPlanVariables {
  id: UUIDString;
  summary?: string | null;
}
```
### Return Type
Recall that executing the `UpdateMyStudyPlan` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyStudyPlanData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyStudyPlanData {
  studyPlan_update?: StudyPlan_Key | null;
}
```
### Using `UpdateMyStudyPlan`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyPlan, UpdateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyPlan` mutation requires an argument of type `UpdateMyStudyPlanVariables`:
const updateMyStudyPlanVars: UpdateMyStudyPlanVariables = {
  id: ..., 
  summary: ..., // optional
};

// Call the `updateMyStudyPlan()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyStudyPlan(updateMyStudyPlanVars);
// Variables can be defined inline as well.
const { data } = await updateMyStudyPlan({ id: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyStudyPlan(dataConnect, updateMyStudyPlanVars);

console.log(data.studyPlan_update);

// Or, you can use the `Promise` API.
updateMyStudyPlan(updateMyStudyPlanVars).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_update);
});
```

### Using `UpdateMyStudyPlan`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyPlanRef, UpdateMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyPlan` mutation requires an argument of type `UpdateMyStudyPlanVariables`:
const updateMyStudyPlanVars: UpdateMyStudyPlanVariables = {
  id: ..., 
  summary: ..., // optional
};

// Call the `updateMyStudyPlanRef()` function to get a reference to the mutation.
const ref = updateMyStudyPlanRef(updateMyStudyPlanVars);
// Variables can be defined inline as well.
const ref = updateMyStudyPlanRef({ id: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyStudyPlanRef(dataConnect, updateMyStudyPlanVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyPlan_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_update);
});
```

## DeleteMyStudyPlan
You can execute the `DeleteMyStudyPlan` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyStudyPlan(vars: DeleteMyStudyPlanVariables): MutationPromise<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;

interface DeleteMyStudyPlanRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyStudyPlanVariables): MutationRef<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
}
export const deleteMyStudyPlanRef: DeleteMyStudyPlanRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyStudyPlan(dc: DataConnect, vars: DeleteMyStudyPlanVariables): MutationPromise<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;

interface DeleteMyStudyPlanRef {
  ...
  (dc: DataConnect, vars: DeleteMyStudyPlanVariables): MutationRef<DeleteMyStudyPlanData, DeleteMyStudyPlanVariables>;
}
export const deleteMyStudyPlanRef: DeleteMyStudyPlanRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyStudyPlanRef:
```typescript
const name = deleteMyStudyPlanRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyStudyPlan` mutation requires an argument of type `DeleteMyStudyPlanVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyStudyPlanVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyStudyPlan` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyStudyPlanData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyStudyPlanData {
  studyPlan_delete?: StudyPlan_Key | null;
}
```
### Using `DeleteMyStudyPlan`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyStudyPlan, DeleteMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyStudyPlan` mutation requires an argument of type `DeleteMyStudyPlanVariables`:
const deleteMyStudyPlanVars: DeleteMyStudyPlanVariables = {
  id: ..., 
};

// Call the `deleteMyStudyPlan()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyStudyPlan(deleteMyStudyPlanVars);
// Variables can be defined inline as well.
const { data } = await deleteMyStudyPlan({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyStudyPlan(dataConnect, deleteMyStudyPlanVars);

console.log(data.studyPlan_delete);

// Or, you can use the `Promise` API.
deleteMyStudyPlan(deleteMyStudyPlanVars).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_delete);
});
```

### Using `DeleteMyStudyPlan`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyStudyPlanRef, DeleteMyStudyPlanVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyStudyPlan` mutation requires an argument of type `DeleteMyStudyPlanVariables`:
const deleteMyStudyPlanVars: DeleteMyStudyPlanVariables = {
  id: ..., 
};

// Call the `deleteMyStudyPlanRef()` function to get a reference to the mutation.
const ref = deleteMyStudyPlanRef(deleteMyStudyPlanVars);
// Variables can be defined inline as well.
const ref = deleteMyStudyPlanRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyStudyPlanRef(dataConnect, deleteMyStudyPlanVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyPlan_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyPlan_delete);
});
```

## CreateMyStudyTask
You can execute the `CreateMyStudyTask` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyStudyTask(vars: CreateMyStudyTaskVariables): MutationPromise<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;

interface CreateMyStudyTaskRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyStudyTaskVariables): MutationRef<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
}
export const createMyStudyTaskRef: CreateMyStudyTaskRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyStudyTask(dc: DataConnect, vars: CreateMyStudyTaskVariables): MutationPromise<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;

interface CreateMyStudyTaskRef {
  ...
  (dc: DataConnect, vars: CreateMyStudyTaskVariables): MutationRef<CreateMyStudyTaskData, CreateMyStudyTaskVariables>;
}
export const createMyStudyTaskRef: CreateMyStudyTaskRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyStudyTaskRef:
```typescript
const name = createMyStudyTaskRef.operationName;
console.log(name);
```

### Variables
The `CreateMyStudyTask` mutation requires an argument of type `CreateMyStudyTaskVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyStudyTaskVariables {
  planId: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `CreateMyStudyTask` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyStudyTaskData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyStudyTaskData {
  studyTask_insert: StudyTask_Key;
}
```
### Using `CreateMyStudyTask`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyStudyTask, CreateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyTask` mutation requires an argument of type `CreateMyStudyTaskVariables`:
const createMyStudyTaskVars: CreateMyStudyTaskVariables = {
  planId: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  subjectName: ..., 
  date: ..., 
  durationMinutes: ..., 
  actualMinutes: ..., 
  priority: ..., 
  taskType: ..., 
  reason: ..., // optional
  completed: ..., 
  completedAt: ..., // optional
};

// Call the `createMyStudyTask()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyStudyTask(createMyStudyTaskVars);
// Variables can be defined inline as well.
const { data } = await createMyStudyTask({ planId: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyStudyTask(dataConnect, createMyStudyTaskVars);

console.log(data.studyTask_insert);

// Or, you can use the `Promise` API.
createMyStudyTask(createMyStudyTaskVars).then((response) => {
  const data = response.data;
  console.log(data.studyTask_insert);
});
```

### Using `CreateMyStudyTask`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyStudyTaskRef, CreateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyStudyTask` mutation requires an argument of type `CreateMyStudyTaskVariables`:
const createMyStudyTaskVars: CreateMyStudyTaskVariables = {
  planId: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  subjectName: ..., 
  date: ..., 
  durationMinutes: ..., 
  actualMinutes: ..., 
  priority: ..., 
  taskType: ..., 
  reason: ..., // optional
  completed: ..., 
  completedAt: ..., // optional
};

// Call the `createMyStudyTaskRef()` function to get a reference to the mutation.
const ref = createMyStudyTaskRef(createMyStudyTaskVars);
// Variables can be defined inline as well.
const ref = createMyStudyTaskRef({ planId: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyStudyTaskRef(dataConnect, createMyStudyTaskVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyTask_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyTask_insert);
});
```

## UpdateMyStudyTask
You can execute the `UpdateMyStudyTask` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyStudyTask(vars: UpdateMyStudyTaskVariables): MutationPromise<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;

interface UpdateMyStudyTaskRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyStudyTaskVariables): MutationRef<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
}
export const updateMyStudyTaskRef: UpdateMyStudyTaskRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyStudyTask(dc: DataConnect, vars: UpdateMyStudyTaskVariables): MutationPromise<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;

interface UpdateMyStudyTaskRef {
  ...
  (dc: DataConnect, vars: UpdateMyStudyTaskVariables): MutationRef<UpdateMyStudyTaskData, UpdateMyStudyTaskVariables>;
}
export const updateMyStudyTaskRef: UpdateMyStudyTaskRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyStudyTaskRef:
```typescript
const name = updateMyStudyTaskRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyStudyTask` mutation requires an argument of type `UpdateMyStudyTaskVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyStudyTaskVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
  subjectName: string;
  date: TimestampString;
  durationMinutes: number;
  actualMinutes: number;
  priority: PriorityLevel;
  taskType: string;
  reason?: string | null;
  completed: boolean;
  completedAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `UpdateMyStudyTask` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyStudyTaskData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyStudyTaskData {
  studyTask_update?: StudyTask_Key | null;
}
```
### Using `UpdateMyStudyTask`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyTask, UpdateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyTask` mutation requires an argument of type `UpdateMyStudyTaskVariables`:
const updateMyStudyTaskVars: UpdateMyStudyTaskVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  subjectName: ..., 
  date: ..., 
  durationMinutes: ..., 
  actualMinutes: ..., 
  priority: ..., 
  taskType: ..., 
  reason: ..., // optional
  completed: ..., 
  completedAt: ..., // optional
};

// Call the `updateMyStudyTask()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyStudyTask(updateMyStudyTaskVars);
// Variables can be defined inline as well.
const { data } = await updateMyStudyTask({ id: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyStudyTask(dataConnect, updateMyStudyTaskVars);

console.log(data.studyTask_update);

// Or, you can use the `Promise` API.
updateMyStudyTask(updateMyStudyTaskVars).then((response) => {
  const data = response.data;
  console.log(data.studyTask_update);
});
```

### Using `UpdateMyStudyTask`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyStudyTaskRef, UpdateMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyStudyTask` mutation requires an argument of type `UpdateMyStudyTaskVariables`:
const updateMyStudyTaskVars: UpdateMyStudyTaskVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
  subjectName: ..., 
  date: ..., 
  durationMinutes: ..., 
  actualMinutes: ..., 
  priority: ..., 
  taskType: ..., 
  reason: ..., // optional
  completed: ..., 
  completedAt: ..., // optional
};

// Call the `updateMyStudyTaskRef()` function to get a reference to the mutation.
const ref = updateMyStudyTaskRef(updateMyStudyTaskVars);
// Variables can be defined inline as well.
const ref = updateMyStudyTaskRef({ id: ..., subjectId: ..., topicId: ..., title: ..., subjectName: ..., date: ..., durationMinutes: ..., actualMinutes: ..., priority: ..., taskType: ..., reason: ..., completed: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyStudyTaskRef(dataConnect, updateMyStudyTaskVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyTask_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyTask_update);
});
```

## DeleteMyStudyTask
You can execute the `DeleteMyStudyTask` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyStudyTask(vars: DeleteMyStudyTaskVariables): MutationPromise<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;

interface DeleteMyStudyTaskRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyStudyTaskVariables): MutationRef<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
}
export const deleteMyStudyTaskRef: DeleteMyStudyTaskRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyStudyTask(dc: DataConnect, vars: DeleteMyStudyTaskVariables): MutationPromise<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;

interface DeleteMyStudyTaskRef {
  ...
  (dc: DataConnect, vars: DeleteMyStudyTaskVariables): MutationRef<DeleteMyStudyTaskData, DeleteMyStudyTaskVariables>;
}
export const deleteMyStudyTaskRef: DeleteMyStudyTaskRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyStudyTaskRef:
```typescript
const name = deleteMyStudyTaskRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyStudyTask` mutation requires an argument of type `DeleteMyStudyTaskVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyStudyTaskVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyStudyTask` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyStudyTaskData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyStudyTaskData {
  studyTask_delete?: StudyTask_Key | null;
}
```
### Using `DeleteMyStudyTask`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyStudyTask, DeleteMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyStudyTask` mutation requires an argument of type `DeleteMyStudyTaskVariables`:
const deleteMyStudyTaskVars: DeleteMyStudyTaskVariables = {
  id: ..., 
};

// Call the `deleteMyStudyTask()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyStudyTask(deleteMyStudyTaskVars);
// Variables can be defined inline as well.
const { data } = await deleteMyStudyTask({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyStudyTask(dataConnect, deleteMyStudyTaskVars);

console.log(data.studyTask_delete);

// Or, you can use the `Promise` API.
deleteMyStudyTask(deleteMyStudyTaskVars).then((response) => {
  const data = response.data;
  console.log(data.studyTask_delete);
});
```

### Using `DeleteMyStudyTask`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyStudyTaskRef, DeleteMyStudyTaskVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyStudyTask` mutation requires an argument of type `DeleteMyStudyTaskVariables`:
const deleteMyStudyTaskVars: DeleteMyStudyTaskVariables = {
  id: ..., 
};

// Call the `deleteMyStudyTaskRef()` function to get a reference to the mutation.
const ref = deleteMyStudyTaskRef(deleteMyStudyTaskVars);
// Variables can be defined inline as well.
const ref = deleteMyStudyTaskRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyStudyTaskRef(dataConnect, deleteMyStudyTaskVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.studyTask_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.studyTask_delete);
});
```

## CreateMyQuiz
You can execute the `CreateMyQuiz` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyQuiz(vars: CreateMyQuizVariables): MutationPromise<CreateMyQuizData, CreateMyQuizVariables>;

interface CreateMyQuizRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyQuizVariables): MutationRef<CreateMyQuizData, CreateMyQuizVariables>;
}
export const createMyQuizRef: CreateMyQuizRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyQuiz(dc: DataConnect, vars: CreateMyQuizVariables): MutationPromise<CreateMyQuizData, CreateMyQuizVariables>;

interface CreateMyQuizRef {
  ...
  (dc: DataConnect, vars: CreateMyQuizVariables): MutationRef<CreateMyQuizData, CreateMyQuizVariables>;
}
export const createMyQuizRef: CreateMyQuizRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyQuizRef:
```typescript
const name = createMyQuizRef.operationName;
console.log(name);
```

### Variables
The `CreateMyQuiz` mutation requires an argument of type `CreateMyQuizVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyQuizVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}
```
### Return Type
Recall that executing the `CreateMyQuiz` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyQuizData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyQuizData {
  quiz_insert: Quiz_Key;
}
```
### Using `CreateMyQuiz`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyQuiz, CreateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyQuiz` mutation requires an argument of type `CreateMyQuizVariables`:
const createMyQuizVars: CreateMyQuizVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  noteId: ..., // optional
  title: ..., 
  difficulty: ..., 
};

// Call the `createMyQuiz()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyQuiz(createMyQuizVars);
// Variables can be defined inline as well.
const { data } = await createMyQuiz({ subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyQuiz(dataConnect, createMyQuizVars);

console.log(data.quiz_insert);

// Or, you can use the `Promise` API.
createMyQuiz(createMyQuizVars).then((response) => {
  const data = response.data;
  console.log(data.quiz_insert);
});
```

### Using `CreateMyQuiz`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyQuizRef, CreateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyQuiz` mutation requires an argument of type `CreateMyQuizVariables`:
const createMyQuizVars: CreateMyQuizVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  noteId: ..., // optional
  title: ..., 
  difficulty: ..., 
};

// Call the `createMyQuizRef()` function to get a reference to the mutation.
const ref = createMyQuizRef(createMyQuizVars);
// Variables can be defined inline as well.
const ref = createMyQuizRef({ subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyQuizRef(dataConnect, createMyQuizVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quiz_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quiz_insert);
});
```

## UpdateMyQuiz
You can execute the `UpdateMyQuiz` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyQuiz(vars: UpdateMyQuizVariables): MutationPromise<UpdateMyQuizData, UpdateMyQuizVariables>;

interface UpdateMyQuizRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyQuizVariables): MutationRef<UpdateMyQuizData, UpdateMyQuizVariables>;
}
export const updateMyQuizRef: UpdateMyQuizRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyQuiz(dc: DataConnect, vars: UpdateMyQuizVariables): MutationPromise<UpdateMyQuizData, UpdateMyQuizVariables>;

interface UpdateMyQuizRef {
  ...
  (dc: DataConnect, vars: UpdateMyQuizVariables): MutationRef<UpdateMyQuizData, UpdateMyQuizVariables>;
}
export const updateMyQuizRef: UpdateMyQuizRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyQuizRef:
```typescript
const name = updateMyQuizRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyQuiz` mutation requires an argument of type `UpdateMyQuizVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyQuizVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  noteId?: UUIDString | null;
  title: string;
  difficulty: string;
}
```
### Return Type
Recall that executing the `UpdateMyQuiz` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyQuizData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyQuizData {
  quiz_update?: Quiz_Key | null;
}
```
### Using `UpdateMyQuiz`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyQuiz, UpdateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyQuiz` mutation requires an argument of type `UpdateMyQuizVariables`:
const updateMyQuizVars: UpdateMyQuizVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  noteId: ..., // optional
  title: ..., 
  difficulty: ..., 
};

// Call the `updateMyQuiz()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyQuiz(updateMyQuizVars);
// Variables can be defined inline as well.
const { data } = await updateMyQuiz({ id: ..., subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyQuiz(dataConnect, updateMyQuizVars);

console.log(data.quiz_update);

// Or, you can use the `Promise` API.
updateMyQuiz(updateMyQuizVars).then((response) => {
  const data = response.data;
  console.log(data.quiz_update);
});
```

### Using `UpdateMyQuiz`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyQuizRef, UpdateMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyQuiz` mutation requires an argument of type `UpdateMyQuizVariables`:
const updateMyQuizVars: UpdateMyQuizVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  noteId: ..., // optional
  title: ..., 
  difficulty: ..., 
};

// Call the `updateMyQuizRef()` function to get a reference to the mutation.
const ref = updateMyQuizRef(updateMyQuizVars);
// Variables can be defined inline as well.
const ref = updateMyQuizRef({ id: ..., subjectId: ..., topicId: ..., noteId: ..., title: ..., difficulty: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyQuizRef(dataConnect, updateMyQuizVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quiz_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quiz_update);
});
```

## DeleteMyQuiz
You can execute the `DeleteMyQuiz` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyQuiz(vars: DeleteMyQuizVariables): MutationPromise<DeleteMyQuizData, DeleteMyQuizVariables>;

interface DeleteMyQuizRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyQuizVariables): MutationRef<DeleteMyQuizData, DeleteMyQuizVariables>;
}
export const deleteMyQuizRef: DeleteMyQuizRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyQuiz(dc: DataConnect, vars: DeleteMyQuizVariables): MutationPromise<DeleteMyQuizData, DeleteMyQuizVariables>;

interface DeleteMyQuizRef {
  ...
  (dc: DataConnect, vars: DeleteMyQuizVariables): MutationRef<DeleteMyQuizData, DeleteMyQuizVariables>;
}
export const deleteMyQuizRef: DeleteMyQuizRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyQuizRef:
```typescript
const name = deleteMyQuizRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyQuiz` mutation requires an argument of type `DeleteMyQuizVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyQuizVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyQuiz` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyQuizData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyQuizData {
  quiz_delete?: Quiz_Key | null;
}
```
### Using `DeleteMyQuiz`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyQuiz, DeleteMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyQuiz` mutation requires an argument of type `DeleteMyQuizVariables`:
const deleteMyQuizVars: DeleteMyQuizVariables = {
  id: ..., 
};

// Call the `deleteMyQuiz()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyQuiz(deleteMyQuizVars);
// Variables can be defined inline as well.
const { data } = await deleteMyQuiz({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyQuiz(dataConnect, deleteMyQuizVars);

console.log(data.quiz_delete);

// Or, you can use the `Promise` API.
deleteMyQuiz(deleteMyQuizVars).then((response) => {
  const data = response.data;
  console.log(data.quiz_delete);
});
```

### Using `DeleteMyQuiz`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyQuizRef, DeleteMyQuizVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyQuiz` mutation requires an argument of type `DeleteMyQuizVariables`:
const deleteMyQuizVars: DeleteMyQuizVariables = {
  id: ..., 
};

// Call the `deleteMyQuizRef()` function to get a reference to the mutation.
const ref = deleteMyQuizRef(deleteMyQuizVars);
// Variables can be defined inline as well.
const ref = deleteMyQuizRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyQuizRef(dataConnect, deleteMyQuizVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quiz_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quiz_delete);
});
```

## CreateMyQuizQuestion
You can execute the `CreateMyQuizQuestion` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyQuizQuestion(vars: CreateMyQuizQuestionVariables): MutationPromise<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;

interface CreateMyQuizQuestionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyQuizQuestionVariables): MutationRef<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
}
export const createMyQuizQuestionRef: CreateMyQuizQuestionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyQuizQuestion(dc: DataConnect, vars: CreateMyQuizQuestionVariables): MutationPromise<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;

interface CreateMyQuizQuestionRef {
  ...
  (dc: DataConnect, vars: CreateMyQuizQuestionVariables): MutationRef<CreateMyQuizQuestionData, CreateMyQuizQuestionVariables>;
}
export const createMyQuizQuestionRef: CreateMyQuizQuestionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyQuizQuestionRef:
```typescript
const name = createMyQuizQuestionRef.operationName;
console.log(name);
```

### Variables
The `CreateMyQuizQuestion` mutation requires an argument of type `CreateMyQuizQuestionVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyQuizQuestionVariables {
  quizId: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}
```
### Return Type
Recall that executing the `CreateMyQuizQuestion` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyQuizQuestionData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyQuizQuestionData {
  quizQuestion_insert: QuizQuestion_Key;
}
```
### Using `CreateMyQuizQuestion`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyQuizQuestion, CreateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyQuizQuestion` mutation requires an argument of type `CreateMyQuizQuestionVariables`:
const createMyQuizQuestionVars: CreateMyQuizQuestionVariables = {
  quizId: ..., 
  question: ..., 
  type: ..., 
  options: ..., 
  answer: ..., 
  explanation: ..., 
};

// Call the `createMyQuizQuestion()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyQuizQuestion(createMyQuizQuestionVars);
// Variables can be defined inline as well.
const { data } = await createMyQuizQuestion({ quizId: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyQuizQuestion(dataConnect, createMyQuizQuestionVars);

console.log(data.quizQuestion_insert);

// Or, you can use the `Promise` API.
createMyQuizQuestion(createMyQuizQuestionVars).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_insert);
});
```

### Using `CreateMyQuizQuestion`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyQuizQuestionRef, CreateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyQuizQuestion` mutation requires an argument of type `CreateMyQuizQuestionVariables`:
const createMyQuizQuestionVars: CreateMyQuizQuestionVariables = {
  quizId: ..., 
  question: ..., 
  type: ..., 
  options: ..., 
  answer: ..., 
  explanation: ..., 
};

// Call the `createMyQuizQuestionRef()` function to get a reference to the mutation.
const ref = createMyQuizQuestionRef(createMyQuizQuestionVars);
// Variables can be defined inline as well.
const ref = createMyQuizQuestionRef({ quizId: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyQuizQuestionRef(dataConnect, createMyQuizQuestionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quizQuestion_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_insert);
});
```

## UpdateMyQuizQuestion
You can execute the `UpdateMyQuizQuestion` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyQuizQuestion(vars: UpdateMyQuizQuestionVariables): MutationPromise<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;

interface UpdateMyQuizQuestionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyQuizQuestionVariables): MutationRef<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
}
export const updateMyQuizQuestionRef: UpdateMyQuizQuestionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyQuizQuestion(dc: DataConnect, vars: UpdateMyQuizQuestionVariables): MutationPromise<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;

interface UpdateMyQuizQuestionRef {
  ...
  (dc: DataConnect, vars: UpdateMyQuizQuestionVariables): MutationRef<UpdateMyQuizQuestionData, UpdateMyQuizQuestionVariables>;
}
export const updateMyQuizQuestionRef: UpdateMyQuizQuestionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyQuizQuestionRef:
```typescript
const name = updateMyQuizQuestionRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyQuizQuestion` mutation requires an argument of type `UpdateMyQuizQuestionVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyQuizQuestionVariables {
  id: UUIDString;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}
```
### Return Type
Recall that executing the `UpdateMyQuizQuestion` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyQuizQuestionData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyQuizQuestionData {
  quizQuestion_update?: QuizQuestion_Key | null;
}
```
### Using `UpdateMyQuizQuestion`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyQuizQuestion, UpdateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyQuizQuestion` mutation requires an argument of type `UpdateMyQuizQuestionVariables`:
const updateMyQuizQuestionVars: UpdateMyQuizQuestionVariables = {
  id: ..., 
  question: ..., 
  type: ..., 
  options: ..., 
  answer: ..., 
  explanation: ..., 
};

// Call the `updateMyQuizQuestion()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyQuizQuestion(updateMyQuizQuestionVars);
// Variables can be defined inline as well.
const { data } = await updateMyQuizQuestion({ id: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyQuizQuestion(dataConnect, updateMyQuizQuestionVars);

console.log(data.quizQuestion_update);

// Or, you can use the `Promise` API.
updateMyQuizQuestion(updateMyQuizQuestionVars).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_update);
});
```

### Using `UpdateMyQuizQuestion`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyQuizQuestionRef, UpdateMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyQuizQuestion` mutation requires an argument of type `UpdateMyQuizQuestionVariables`:
const updateMyQuizQuestionVars: UpdateMyQuizQuestionVariables = {
  id: ..., 
  question: ..., 
  type: ..., 
  options: ..., 
  answer: ..., 
  explanation: ..., 
};

// Call the `updateMyQuizQuestionRef()` function to get a reference to the mutation.
const ref = updateMyQuizQuestionRef(updateMyQuizQuestionVars);
// Variables can be defined inline as well.
const ref = updateMyQuizQuestionRef({ id: ..., question: ..., type: ..., options: ..., answer: ..., explanation: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyQuizQuestionRef(dataConnect, updateMyQuizQuestionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quizQuestion_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_update);
});
```

## DeleteMyQuizQuestion
You can execute the `DeleteMyQuizQuestion` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyQuizQuestion(vars: DeleteMyQuizQuestionVariables): MutationPromise<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;

interface DeleteMyQuizQuestionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyQuizQuestionVariables): MutationRef<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
}
export const deleteMyQuizQuestionRef: DeleteMyQuizQuestionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyQuizQuestion(dc: DataConnect, vars: DeleteMyQuizQuestionVariables): MutationPromise<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;

interface DeleteMyQuizQuestionRef {
  ...
  (dc: DataConnect, vars: DeleteMyQuizQuestionVariables): MutationRef<DeleteMyQuizQuestionData, DeleteMyQuizQuestionVariables>;
}
export const deleteMyQuizQuestionRef: DeleteMyQuizQuestionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyQuizQuestionRef:
```typescript
const name = deleteMyQuizQuestionRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyQuizQuestion` mutation requires an argument of type `DeleteMyQuizQuestionVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyQuizQuestionVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyQuizQuestion` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyQuizQuestionData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyQuizQuestionData {
  quizQuestion_delete?: QuizQuestion_Key | null;
}
```
### Using `DeleteMyQuizQuestion`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyQuizQuestion, DeleteMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyQuizQuestion` mutation requires an argument of type `DeleteMyQuizQuestionVariables`:
const deleteMyQuizQuestionVars: DeleteMyQuizQuestionVariables = {
  id: ..., 
};

// Call the `deleteMyQuizQuestion()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyQuizQuestion(deleteMyQuizQuestionVars);
// Variables can be defined inline as well.
const { data } = await deleteMyQuizQuestion({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyQuizQuestion(dataConnect, deleteMyQuizQuestionVars);

console.log(data.quizQuestion_delete);

// Or, you can use the `Promise` API.
deleteMyQuizQuestion(deleteMyQuizQuestionVars).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_delete);
});
```

### Using `DeleteMyQuizQuestion`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyQuizQuestionRef, DeleteMyQuizQuestionVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyQuizQuestion` mutation requires an argument of type `DeleteMyQuizQuestionVariables`:
const deleteMyQuizQuestionVars: DeleteMyQuizQuestionVariables = {
  id: ..., 
};

// Call the `deleteMyQuizQuestionRef()` function to get a reference to the mutation.
const ref = deleteMyQuizQuestionRef(deleteMyQuizQuestionVars);
// Variables can be defined inline as well.
const ref = deleteMyQuizQuestionRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyQuizQuestionRef(dataConnect, deleteMyQuizQuestionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quizQuestion_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quizQuestion_delete);
});
```

## RecordMyQuizAttempt
You can execute the `RecordMyQuizAttempt` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
recordMyQuizAttempt(vars: RecordMyQuizAttemptVariables): MutationPromise<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;

interface RecordMyQuizAttemptRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: RecordMyQuizAttemptVariables): MutationRef<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
}
export const recordMyQuizAttemptRef: RecordMyQuizAttemptRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
recordMyQuizAttempt(dc: DataConnect, vars: RecordMyQuizAttemptVariables): MutationPromise<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;

interface RecordMyQuizAttemptRef {
  ...
  (dc: DataConnect, vars: RecordMyQuizAttemptVariables): MutationRef<RecordMyQuizAttemptData, RecordMyQuizAttemptVariables>;
}
export const recordMyQuizAttemptRef: RecordMyQuizAttemptRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the recordMyQuizAttemptRef:
```typescript
const name = recordMyQuizAttemptRef.operationName;
console.log(name);
```

### Variables
The `RecordMyQuizAttempt` mutation requires an argument of type `RecordMyQuizAttemptVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface RecordMyQuizAttemptVariables {
  quizId: UUIDString;
  score: number;
  totalQuestions: number;
}
```
### Return Type
Recall that executing the `RecordMyQuizAttempt` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `RecordMyQuizAttemptData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface RecordMyQuizAttemptData {
  quizAttempt_insert: QuizAttempt_Key;
}
```
### Using `RecordMyQuizAttempt`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, recordMyQuizAttempt, RecordMyQuizAttemptVariables } from '@smartstudy/dataconnect-client-generated';

// The `RecordMyQuizAttempt` mutation requires an argument of type `RecordMyQuizAttemptVariables`:
const recordMyQuizAttemptVars: RecordMyQuizAttemptVariables = {
  quizId: ..., 
  score: ..., 
  totalQuestions: ..., 
};

// Call the `recordMyQuizAttempt()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await recordMyQuizAttempt(recordMyQuizAttemptVars);
// Variables can be defined inline as well.
const { data } = await recordMyQuizAttempt({ quizId: ..., score: ..., totalQuestions: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await recordMyQuizAttempt(dataConnect, recordMyQuizAttemptVars);

console.log(data.quizAttempt_insert);

// Or, you can use the `Promise` API.
recordMyQuizAttempt(recordMyQuizAttemptVars).then((response) => {
  const data = response.data;
  console.log(data.quizAttempt_insert);
});
```

### Using `RecordMyQuizAttempt`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, recordMyQuizAttemptRef, RecordMyQuizAttemptVariables } from '@smartstudy/dataconnect-client-generated';

// The `RecordMyQuizAttempt` mutation requires an argument of type `RecordMyQuizAttemptVariables`:
const recordMyQuizAttemptVars: RecordMyQuizAttemptVariables = {
  quizId: ..., 
  score: ..., 
  totalQuestions: ..., 
};

// Call the `recordMyQuizAttemptRef()` function to get a reference to the mutation.
const ref = recordMyQuizAttemptRef(recordMyQuizAttemptVars);
// Variables can be defined inline as well.
const ref = recordMyQuizAttemptRef({ quizId: ..., score: ..., totalQuestions: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = recordMyQuizAttemptRef(dataConnect, recordMyQuizAttemptVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.quizAttempt_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.quizAttempt_insert);
});
```

## CreateMyFlashcardDeck
You can execute the `CreateMyFlashcardDeck` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyFlashcardDeck(vars: CreateMyFlashcardDeckVariables): MutationPromise<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;

interface CreateMyFlashcardDeckRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyFlashcardDeckVariables): MutationRef<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
}
export const createMyFlashcardDeckRef: CreateMyFlashcardDeckRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyFlashcardDeck(dc: DataConnect, vars: CreateMyFlashcardDeckVariables): MutationPromise<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;

interface CreateMyFlashcardDeckRef {
  ...
  (dc: DataConnect, vars: CreateMyFlashcardDeckVariables): MutationRef<CreateMyFlashcardDeckData, CreateMyFlashcardDeckVariables>;
}
export const createMyFlashcardDeckRef: CreateMyFlashcardDeckRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyFlashcardDeckRef:
```typescript
const name = createMyFlashcardDeckRef.operationName;
console.log(name);
```

### Variables
The `CreateMyFlashcardDeck` mutation requires an argument of type `CreateMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyFlashcardDeckVariables {
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}
```
### Return Type
Recall that executing the `CreateMyFlashcardDeck` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyFlashcardDeckData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyFlashcardDeckData {
  flashcardDeck_insert: FlashcardDeck_Key;
}
```
### Using `CreateMyFlashcardDeck`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyFlashcardDeck, CreateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyFlashcardDeck` mutation requires an argument of type `CreateMyFlashcardDeckVariables`:
const createMyFlashcardDeckVars: CreateMyFlashcardDeckVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
};

// Call the `createMyFlashcardDeck()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyFlashcardDeck(createMyFlashcardDeckVars);
// Variables can be defined inline as well.
const { data } = await createMyFlashcardDeck({ subjectId: ..., topicId: ..., title: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyFlashcardDeck(dataConnect, createMyFlashcardDeckVars);

console.log(data.flashcardDeck_insert);

// Or, you can use the `Promise` API.
createMyFlashcardDeck(createMyFlashcardDeckVars).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_insert);
});
```

### Using `CreateMyFlashcardDeck`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyFlashcardDeckRef, CreateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyFlashcardDeck` mutation requires an argument of type `CreateMyFlashcardDeckVariables`:
const createMyFlashcardDeckVars: CreateMyFlashcardDeckVariables = {
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
};

// Call the `createMyFlashcardDeckRef()` function to get a reference to the mutation.
const ref = createMyFlashcardDeckRef(createMyFlashcardDeckVars);
// Variables can be defined inline as well.
const ref = createMyFlashcardDeckRef({ subjectId: ..., topicId: ..., title: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyFlashcardDeckRef(dataConnect, createMyFlashcardDeckVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcardDeck_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_insert);
});
```

## UpdateMyFlashcardDeck
You can execute the `UpdateMyFlashcardDeck` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyFlashcardDeck(vars: UpdateMyFlashcardDeckVariables): MutationPromise<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;

interface UpdateMyFlashcardDeckRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyFlashcardDeckVariables): MutationRef<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
}
export const updateMyFlashcardDeckRef: UpdateMyFlashcardDeckRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyFlashcardDeck(dc: DataConnect, vars: UpdateMyFlashcardDeckVariables): MutationPromise<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;

interface UpdateMyFlashcardDeckRef {
  ...
  (dc: DataConnect, vars: UpdateMyFlashcardDeckVariables): MutationRef<UpdateMyFlashcardDeckData, UpdateMyFlashcardDeckVariables>;
}
export const updateMyFlashcardDeckRef: UpdateMyFlashcardDeckRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyFlashcardDeckRef:
```typescript
const name = updateMyFlashcardDeckRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyFlashcardDeck` mutation requires an argument of type `UpdateMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyFlashcardDeckVariables {
  id: UUIDString;
  subjectId?: UUIDString | null;
  topicId?: UUIDString | null;
  title: string;
}
```
### Return Type
Recall that executing the `UpdateMyFlashcardDeck` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyFlashcardDeckData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyFlashcardDeckData {
  flashcardDeck_update?: FlashcardDeck_Key | null;
}
```
### Using `UpdateMyFlashcardDeck`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyFlashcardDeck, UpdateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyFlashcardDeck` mutation requires an argument of type `UpdateMyFlashcardDeckVariables`:
const updateMyFlashcardDeckVars: UpdateMyFlashcardDeckVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
};

// Call the `updateMyFlashcardDeck()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyFlashcardDeck(updateMyFlashcardDeckVars);
// Variables can be defined inline as well.
const { data } = await updateMyFlashcardDeck({ id: ..., subjectId: ..., topicId: ..., title: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyFlashcardDeck(dataConnect, updateMyFlashcardDeckVars);

console.log(data.flashcardDeck_update);

// Or, you can use the `Promise` API.
updateMyFlashcardDeck(updateMyFlashcardDeckVars).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_update);
});
```

### Using `UpdateMyFlashcardDeck`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyFlashcardDeckRef, UpdateMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyFlashcardDeck` mutation requires an argument of type `UpdateMyFlashcardDeckVariables`:
const updateMyFlashcardDeckVars: UpdateMyFlashcardDeckVariables = {
  id: ..., 
  subjectId: ..., // optional
  topicId: ..., // optional
  title: ..., 
};

// Call the `updateMyFlashcardDeckRef()` function to get a reference to the mutation.
const ref = updateMyFlashcardDeckRef(updateMyFlashcardDeckVars);
// Variables can be defined inline as well.
const ref = updateMyFlashcardDeckRef({ id: ..., subjectId: ..., topicId: ..., title: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyFlashcardDeckRef(dataConnect, updateMyFlashcardDeckVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcardDeck_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_update);
});
```

## DeleteMyFlashcardDeck
You can execute the `DeleteMyFlashcardDeck` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyFlashcardDeck(vars: DeleteMyFlashcardDeckVariables): MutationPromise<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;

interface DeleteMyFlashcardDeckRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyFlashcardDeckVariables): MutationRef<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
}
export const deleteMyFlashcardDeckRef: DeleteMyFlashcardDeckRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyFlashcardDeck(dc: DataConnect, vars: DeleteMyFlashcardDeckVariables): MutationPromise<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;

interface DeleteMyFlashcardDeckRef {
  ...
  (dc: DataConnect, vars: DeleteMyFlashcardDeckVariables): MutationRef<DeleteMyFlashcardDeckData, DeleteMyFlashcardDeckVariables>;
}
export const deleteMyFlashcardDeckRef: DeleteMyFlashcardDeckRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyFlashcardDeckRef:
```typescript
const name = deleteMyFlashcardDeckRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyFlashcardDeck` mutation requires an argument of type `DeleteMyFlashcardDeckVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyFlashcardDeckVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyFlashcardDeck` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyFlashcardDeckData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyFlashcardDeckData {
  flashcardDeck_delete?: FlashcardDeck_Key | null;
}
```
### Using `DeleteMyFlashcardDeck`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyFlashcardDeck, DeleteMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyFlashcardDeck` mutation requires an argument of type `DeleteMyFlashcardDeckVariables`:
const deleteMyFlashcardDeckVars: DeleteMyFlashcardDeckVariables = {
  id: ..., 
};

// Call the `deleteMyFlashcardDeck()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyFlashcardDeck(deleteMyFlashcardDeckVars);
// Variables can be defined inline as well.
const { data } = await deleteMyFlashcardDeck({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyFlashcardDeck(dataConnect, deleteMyFlashcardDeckVars);

console.log(data.flashcardDeck_delete);

// Or, you can use the `Promise` API.
deleteMyFlashcardDeck(deleteMyFlashcardDeckVars).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_delete);
});
```

### Using `DeleteMyFlashcardDeck`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyFlashcardDeckRef, DeleteMyFlashcardDeckVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyFlashcardDeck` mutation requires an argument of type `DeleteMyFlashcardDeckVariables`:
const deleteMyFlashcardDeckVars: DeleteMyFlashcardDeckVariables = {
  id: ..., 
};

// Call the `deleteMyFlashcardDeckRef()` function to get a reference to the mutation.
const ref = deleteMyFlashcardDeckRef(deleteMyFlashcardDeckVars);
// Variables can be defined inline as well.
const ref = deleteMyFlashcardDeckRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyFlashcardDeckRef(dataConnect, deleteMyFlashcardDeckVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcardDeck_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcardDeck_delete);
});
```

## CreateMyFlashcard
You can execute the `CreateMyFlashcard` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
createMyFlashcard(vars: CreateMyFlashcardVariables): MutationPromise<CreateMyFlashcardData, CreateMyFlashcardVariables>;

interface CreateMyFlashcardRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyFlashcardVariables): MutationRef<CreateMyFlashcardData, CreateMyFlashcardVariables>;
}
export const createMyFlashcardRef: CreateMyFlashcardRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyFlashcard(dc: DataConnect, vars: CreateMyFlashcardVariables): MutationPromise<CreateMyFlashcardData, CreateMyFlashcardVariables>;

interface CreateMyFlashcardRef {
  ...
  (dc: DataConnect, vars: CreateMyFlashcardVariables): MutationRef<CreateMyFlashcardData, CreateMyFlashcardVariables>;
}
export const createMyFlashcardRef: CreateMyFlashcardRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyFlashcardRef:
```typescript
const name = createMyFlashcardRef.operationName;
console.log(name);
```

### Variables
The `CreateMyFlashcard` mutation requires an argument of type `CreateMyFlashcardVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyFlashcardVariables {
  deckId: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
}
```
### Return Type
Recall that executing the `CreateMyFlashcard` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyFlashcardData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyFlashcardData {
  flashcard_insert: Flashcard_Key;
}
```
### Using `CreateMyFlashcard`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyFlashcard, CreateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyFlashcard` mutation requires an argument of type `CreateMyFlashcardVariables`:
const createMyFlashcardVars: CreateMyFlashcardVariables = {
  deckId: ..., 
  topicId: ..., // optional
  front: ..., 
  back: ..., 
};

// Call the `createMyFlashcard()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyFlashcard(createMyFlashcardVars);
// Variables can be defined inline as well.
const { data } = await createMyFlashcard({ deckId: ..., topicId: ..., front: ..., back: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyFlashcard(dataConnect, createMyFlashcardVars);

console.log(data.flashcard_insert);

// Or, you can use the `Promise` API.
createMyFlashcard(createMyFlashcardVars).then((response) => {
  const data = response.data;
  console.log(data.flashcard_insert);
});
```

### Using `CreateMyFlashcard`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyFlashcardRef, CreateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `CreateMyFlashcard` mutation requires an argument of type `CreateMyFlashcardVariables`:
const createMyFlashcardVars: CreateMyFlashcardVariables = {
  deckId: ..., 
  topicId: ..., // optional
  front: ..., 
  back: ..., 
};

// Call the `createMyFlashcardRef()` function to get a reference to the mutation.
const ref = createMyFlashcardRef(createMyFlashcardVars);
// Variables can be defined inline as well.
const ref = createMyFlashcardRef({ deckId: ..., topicId: ..., front: ..., back: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyFlashcardRef(dataConnect, createMyFlashcardVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcard_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcard_insert);
});
```

## UpdateMyFlashcard
You can execute the `UpdateMyFlashcard` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyFlashcard(vars: UpdateMyFlashcardVariables): MutationPromise<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;

interface UpdateMyFlashcardRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyFlashcardVariables): MutationRef<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
}
export const updateMyFlashcardRef: UpdateMyFlashcardRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyFlashcard(dc: DataConnect, vars: UpdateMyFlashcardVariables): MutationPromise<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;

interface UpdateMyFlashcardRef {
  ...
  (dc: DataConnect, vars: UpdateMyFlashcardVariables): MutationRef<UpdateMyFlashcardData, UpdateMyFlashcardVariables>;
}
export const updateMyFlashcardRef: UpdateMyFlashcardRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyFlashcardRef:
```typescript
const name = updateMyFlashcardRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyFlashcard` mutation requires an argument of type `UpdateMyFlashcardVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyFlashcardVariables {
  id: UUIDString;
  topicId?: UUIDString | null;
  front: string;
  back: string;
  reviewStage: number;
  lastReviewedAt?: TimestampString | null;
  nextReviewAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `UpdateMyFlashcard` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyFlashcardData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyFlashcardData {
  flashcard_update?: Flashcard_Key | null;
}
```
### Using `UpdateMyFlashcard`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyFlashcard, UpdateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyFlashcard` mutation requires an argument of type `UpdateMyFlashcardVariables`:
const updateMyFlashcardVars: UpdateMyFlashcardVariables = {
  id: ..., 
  topicId: ..., // optional
  front: ..., 
  back: ..., 
  reviewStage: ..., 
  lastReviewedAt: ..., // optional
  nextReviewAt: ..., // optional
};

// Call the `updateMyFlashcard()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyFlashcard(updateMyFlashcardVars);
// Variables can be defined inline as well.
const { data } = await updateMyFlashcard({ id: ..., topicId: ..., front: ..., back: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyFlashcard(dataConnect, updateMyFlashcardVars);

console.log(data.flashcard_update);

// Or, you can use the `Promise` API.
updateMyFlashcard(updateMyFlashcardVars).then((response) => {
  const data = response.data;
  console.log(data.flashcard_update);
});
```

### Using `UpdateMyFlashcard`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyFlashcardRef, UpdateMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyFlashcard` mutation requires an argument of type `UpdateMyFlashcardVariables`:
const updateMyFlashcardVars: UpdateMyFlashcardVariables = {
  id: ..., 
  topicId: ..., // optional
  front: ..., 
  back: ..., 
  reviewStage: ..., 
  lastReviewedAt: ..., // optional
  nextReviewAt: ..., // optional
};

// Call the `updateMyFlashcardRef()` function to get a reference to the mutation.
const ref = updateMyFlashcardRef(updateMyFlashcardVars);
// Variables can be defined inline as well.
const ref = updateMyFlashcardRef({ id: ..., topicId: ..., front: ..., back: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyFlashcardRef(dataConnect, updateMyFlashcardVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcard_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcard_update);
});
```

## DeleteMyFlashcard
You can execute the `DeleteMyFlashcard` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
deleteMyFlashcard(vars: DeleteMyFlashcardVariables): MutationPromise<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;

interface DeleteMyFlashcardRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMyFlashcardVariables): MutationRef<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
}
export const deleteMyFlashcardRef: DeleteMyFlashcardRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMyFlashcard(dc: DataConnect, vars: DeleteMyFlashcardVariables): MutationPromise<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;

interface DeleteMyFlashcardRef {
  ...
  (dc: DataConnect, vars: DeleteMyFlashcardVariables): MutationRef<DeleteMyFlashcardData, DeleteMyFlashcardVariables>;
}
export const deleteMyFlashcardRef: DeleteMyFlashcardRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMyFlashcardRef:
```typescript
const name = deleteMyFlashcardRef.operationName;
console.log(name);
```

### Variables
The `DeleteMyFlashcard` mutation requires an argument of type `DeleteMyFlashcardVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMyFlashcardVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMyFlashcard` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMyFlashcardData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMyFlashcardData {
  flashcard_delete?: Flashcard_Key | null;
}
```
### Using `DeleteMyFlashcard`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMyFlashcard, DeleteMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyFlashcard` mutation requires an argument of type `DeleteMyFlashcardVariables`:
const deleteMyFlashcardVars: DeleteMyFlashcardVariables = {
  id: ..., 
};

// Call the `deleteMyFlashcard()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMyFlashcard(deleteMyFlashcardVars);
// Variables can be defined inline as well.
const { data } = await deleteMyFlashcard({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMyFlashcard(dataConnect, deleteMyFlashcardVars);

console.log(data.flashcard_delete);

// Or, you can use the `Promise` API.
deleteMyFlashcard(deleteMyFlashcardVars).then((response) => {
  const data = response.data;
  console.log(data.flashcard_delete);
});
```

### Using `DeleteMyFlashcard`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMyFlashcardRef, DeleteMyFlashcardVariables } from '@smartstudy/dataconnect-client-generated';

// The `DeleteMyFlashcard` mutation requires an argument of type `DeleteMyFlashcardVariables`:
const deleteMyFlashcardVars: DeleteMyFlashcardVariables = {
  id: ..., 
};

// Call the `deleteMyFlashcardRef()` function to get a reference to the mutation.
const ref = deleteMyFlashcardRef(deleteMyFlashcardVars);
// Variables can be defined inline as well.
const ref = deleteMyFlashcardRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMyFlashcardRef(dataConnect, deleteMyFlashcardVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.flashcard_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.flashcard_delete);
});
```

## AdminCreateUserGamificationProfile
You can execute the `AdminCreateUserGamificationProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
adminCreateUserGamificationProfile(vars: AdminCreateUserGamificationProfileVariables): MutationPromise<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;

interface AdminCreateUserGamificationProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateUserGamificationProfileVariables): MutationRef<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
}
export const adminCreateUserGamificationProfileRef: AdminCreateUserGamificationProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminCreateUserGamificationProfile(dc: DataConnect, vars: AdminCreateUserGamificationProfileVariables): MutationPromise<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;

interface AdminCreateUserGamificationProfileRef {
  ...
  (dc: DataConnect, vars: AdminCreateUserGamificationProfileVariables): MutationRef<AdminCreateUserGamificationProfileData, AdminCreateUserGamificationProfileVariables>;
}
export const adminCreateUserGamificationProfileRef: AdminCreateUserGamificationProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminCreateUserGamificationProfileRef:
```typescript
const name = adminCreateUserGamificationProfileRef.operationName;
console.log(name);
```

### Variables
The `AdminCreateUserGamificationProfile` mutation requires an argument of type `AdminCreateUserGamificationProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminCreateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}
```
### Return Type
Recall that executing the `AdminCreateUserGamificationProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminCreateUserGamificationProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminCreateUserGamificationProfileData {
  gamificationProfile_insert: GamificationProfile_Key;
}
```
### Using `AdminCreateUserGamificationProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminCreateUserGamificationProfile, AdminCreateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminCreateUserGamificationProfile` mutation requires an argument of type `AdminCreateUserGamificationProfileVariables`:
const adminCreateUserGamificationProfileVars: AdminCreateUserGamificationProfileVariables = {
  userId: ..., 
  xp: ..., 
  level: ..., 
  streakDays: ..., 
  lastStudyDate: ..., // optional
};

// Call the `adminCreateUserGamificationProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminCreateUserGamificationProfile(adminCreateUserGamificationProfileVars);
// Variables can be defined inline as well.
const { data } = await adminCreateUserGamificationProfile({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminCreateUserGamificationProfile(dataConnect, adminCreateUserGamificationProfileVars);

console.log(data.gamificationProfile_insert);

// Or, you can use the `Promise` API.
adminCreateUserGamificationProfile(adminCreateUserGamificationProfileVars).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_insert);
});
```

### Using `AdminCreateUserGamificationProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminCreateUserGamificationProfileRef, AdminCreateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminCreateUserGamificationProfile` mutation requires an argument of type `AdminCreateUserGamificationProfileVariables`:
const adminCreateUserGamificationProfileVars: AdminCreateUserGamificationProfileVariables = {
  userId: ..., 
  xp: ..., 
  level: ..., 
  streakDays: ..., 
  lastStudyDate: ..., // optional
};

// Call the `adminCreateUserGamificationProfileRef()` function to get a reference to the mutation.
const ref = adminCreateUserGamificationProfileRef(adminCreateUserGamificationProfileVars);
// Variables can be defined inline as well.
const ref = adminCreateUserGamificationProfileRef({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminCreateUserGamificationProfileRef(dataConnect, adminCreateUserGamificationProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gamificationProfile_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_insert);
});
```

## AdminUpdateUserGamificationProfile
You can execute the `AdminUpdateUserGamificationProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
adminUpdateUserGamificationProfile(vars: AdminUpdateUserGamificationProfileVariables): MutationPromise<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;

interface AdminUpdateUserGamificationProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateUserGamificationProfileVariables): MutationRef<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
}
export const adminUpdateUserGamificationProfileRef: AdminUpdateUserGamificationProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpdateUserGamificationProfile(dc: DataConnect, vars: AdminUpdateUserGamificationProfileVariables): MutationPromise<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;

interface AdminUpdateUserGamificationProfileRef {
  ...
  (dc: DataConnect, vars: AdminUpdateUserGamificationProfileVariables): MutationRef<AdminUpdateUserGamificationProfileData, AdminUpdateUserGamificationProfileVariables>;
}
export const adminUpdateUserGamificationProfileRef: AdminUpdateUserGamificationProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpdateUserGamificationProfileRef:
```typescript
const name = adminUpdateUserGamificationProfileRef.operationName;
console.log(name);
```

### Variables
The `AdminUpdateUserGamificationProfile` mutation requires an argument of type `AdminUpdateUserGamificationProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpdateUserGamificationProfileVariables {
  userId: string;
  xp: number;
  level: number;
  streakDays: number;
  lastStudyDate?: TimestampString | null;
}
```
### Return Type
Recall that executing the `AdminUpdateUserGamificationProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpdateUserGamificationProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpdateUserGamificationProfileData {
  gamificationProfile_update?: GamificationProfile_Key | null;
}
```
### Using `AdminUpdateUserGamificationProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpdateUserGamificationProfile, AdminUpdateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminUpdateUserGamificationProfile` mutation requires an argument of type `AdminUpdateUserGamificationProfileVariables`:
const adminUpdateUserGamificationProfileVars: AdminUpdateUserGamificationProfileVariables = {
  userId: ..., 
  xp: ..., 
  level: ..., 
  streakDays: ..., 
  lastStudyDate: ..., // optional
};

// Call the `adminUpdateUserGamificationProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpdateUserGamificationProfile(adminUpdateUserGamificationProfileVars);
// Variables can be defined inline as well.
const { data } = await adminUpdateUserGamificationProfile({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpdateUserGamificationProfile(dataConnect, adminUpdateUserGamificationProfileVars);

console.log(data.gamificationProfile_update);

// Or, you can use the `Promise` API.
adminUpdateUserGamificationProfile(adminUpdateUserGamificationProfileVars).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_update);
});
```

### Using `AdminUpdateUserGamificationProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpdateUserGamificationProfileRef, AdminUpdateUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminUpdateUserGamificationProfile` mutation requires an argument of type `AdminUpdateUserGamificationProfileVariables`:
const adminUpdateUserGamificationProfileVars: AdminUpdateUserGamificationProfileVariables = {
  userId: ..., 
  xp: ..., 
  level: ..., 
  streakDays: ..., 
  lastStudyDate: ..., // optional
};

// Call the `adminUpdateUserGamificationProfileRef()` function to get a reference to the mutation.
const ref = adminUpdateUserGamificationProfileRef(adminUpdateUserGamificationProfileVars);
// Variables can be defined inline as well.
const ref = adminUpdateUserGamificationProfileRef({ userId: ..., xp: ..., level: ..., streakDays: ..., lastStudyDate: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpdateUserGamificationProfileRef(dataConnect, adminUpdateUserGamificationProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gamificationProfile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_update);
});
```

## AdminDeleteUserGamificationProfile
You can execute the `AdminDeleteUserGamificationProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
adminDeleteUserGamificationProfile(vars: AdminDeleteUserGamificationProfileVariables): MutationPromise<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;

interface AdminDeleteUserGamificationProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserGamificationProfileVariables): MutationRef<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
}
export const adminDeleteUserGamificationProfileRef: AdminDeleteUserGamificationProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteUserGamificationProfile(dc: DataConnect, vars: AdminDeleteUserGamificationProfileVariables): MutationPromise<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;

interface AdminDeleteUserGamificationProfileRef {
  ...
  (dc: DataConnect, vars: AdminDeleteUserGamificationProfileVariables): MutationRef<AdminDeleteUserGamificationProfileData, AdminDeleteUserGamificationProfileVariables>;
}
export const adminDeleteUserGamificationProfileRef: AdminDeleteUserGamificationProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteUserGamificationProfileRef:
```typescript
const name = adminDeleteUserGamificationProfileRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteUserGamificationProfile` mutation requires an argument of type `AdminDeleteUserGamificationProfileVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteUserGamificationProfileVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `AdminDeleteUserGamificationProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteUserGamificationProfileData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteUserGamificationProfileData {
  gamificationProfile_delete?: GamificationProfile_Key | null;
}
```
### Using `AdminDeleteUserGamificationProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserGamificationProfile, AdminDeleteUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminDeleteUserGamificationProfile` mutation requires an argument of type `AdminDeleteUserGamificationProfileVariables`:
const adminDeleteUserGamificationProfileVars: AdminDeleteUserGamificationProfileVariables = {
  userId: ..., 
};

// Call the `adminDeleteUserGamificationProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteUserGamificationProfile(adminDeleteUserGamificationProfileVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteUserGamificationProfile({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteUserGamificationProfile(dataConnect, adminDeleteUserGamificationProfileVars);

console.log(data.gamificationProfile_delete);

// Or, you can use the `Promise` API.
adminDeleteUserGamificationProfile(adminDeleteUserGamificationProfileVars).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_delete);
});
```

### Using `AdminDeleteUserGamificationProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserGamificationProfileRef, AdminDeleteUserGamificationProfileVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminDeleteUserGamificationProfile` mutation requires an argument of type `AdminDeleteUserGamificationProfileVariables`:
const adminDeleteUserGamificationProfileVars: AdminDeleteUserGamificationProfileVariables = {
  userId: ..., 
};

// Call the `adminDeleteUserGamificationProfileRef()` function to get a reference to the mutation.
const ref = adminDeleteUserGamificationProfileRef(adminDeleteUserGamificationProfileVars);
// Variables can be defined inline as well.
const ref = adminDeleteUserGamificationProfileRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteUserGamificationProfileRef(dataConnect, adminDeleteUserGamificationProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gamificationProfile_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gamificationProfile_delete);
});
```

## AdminCreateUserAchievement
You can execute the `AdminCreateUserAchievement` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
adminCreateUserAchievement(vars: AdminCreateUserAchievementVariables): MutationPromise<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;

interface AdminCreateUserAchievementRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateUserAchievementVariables): MutationRef<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
}
export const adminCreateUserAchievementRef: AdminCreateUserAchievementRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminCreateUserAchievement(dc: DataConnect, vars: AdminCreateUserAchievementVariables): MutationPromise<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;

interface AdminCreateUserAchievementRef {
  ...
  (dc: DataConnect, vars: AdminCreateUserAchievementVariables): MutationRef<AdminCreateUserAchievementData, AdminCreateUserAchievementVariables>;
}
export const adminCreateUserAchievementRef: AdminCreateUserAchievementRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminCreateUserAchievementRef:
```typescript
const name = adminCreateUserAchievementRef.operationName;
console.log(name);
```

### Variables
The `AdminCreateUserAchievement` mutation requires an argument of type `AdminCreateUserAchievementVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminCreateUserAchievementVariables {
  userId: string;
  achievementKey: string;
}
```
### Return Type
Recall that executing the `AdminCreateUserAchievement` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminCreateUserAchievementData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminCreateUserAchievementData {
  userAchievement_insert: UserAchievement_Key;
}
```
### Using `AdminCreateUserAchievement`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminCreateUserAchievement, AdminCreateUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminCreateUserAchievement` mutation requires an argument of type `AdminCreateUserAchievementVariables`:
const adminCreateUserAchievementVars: AdminCreateUserAchievementVariables = {
  userId: ..., 
  achievementKey: ..., 
};

// Call the `adminCreateUserAchievement()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminCreateUserAchievement(adminCreateUserAchievementVars);
// Variables can be defined inline as well.
const { data } = await adminCreateUserAchievement({ userId: ..., achievementKey: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminCreateUserAchievement(dataConnect, adminCreateUserAchievementVars);

console.log(data.userAchievement_insert);

// Or, you can use the `Promise` API.
adminCreateUserAchievement(adminCreateUserAchievementVars).then((response) => {
  const data = response.data;
  console.log(data.userAchievement_insert);
});
```

### Using `AdminCreateUserAchievement`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminCreateUserAchievementRef, AdminCreateUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminCreateUserAchievement` mutation requires an argument of type `AdminCreateUserAchievementVariables`:
const adminCreateUserAchievementVars: AdminCreateUserAchievementVariables = {
  userId: ..., 
  achievementKey: ..., 
};

// Call the `adminCreateUserAchievementRef()` function to get a reference to the mutation.
const ref = adminCreateUserAchievementRef(adminCreateUserAchievementVars);
// Variables can be defined inline as well.
const ref = adminCreateUserAchievementRef({ userId: ..., achievementKey: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminCreateUserAchievementRef(dataConnect, adminCreateUserAchievementVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userAchievement_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userAchievement_insert);
});
```

## AdminDeleteUserAchievement
You can execute the `AdminDeleteUserAchievement` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
adminDeleteUserAchievement(vars: AdminDeleteUserAchievementVariables): MutationPromise<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;

interface AdminDeleteUserAchievementRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserAchievementVariables): MutationRef<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
}
export const adminDeleteUserAchievementRef: AdminDeleteUserAchievementRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteUserAchievement(dc: DataConnect, vars: AdminDeleteUserAchievementVariables): MutationPromise<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;

interface AdminDeleteUserAchievementRef {
  ...
  (dc: DataConnect, vars: AdminDeleteUserAchievementVariables): MutationRef<AdminDeleteUserAchievementData, AdminDeleteUserAchievementVariables>;
}
export const adminDeleteUserAchievementRef: AdminDeleteUserAchievementRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteUserAchievementRef:
```typescript
const name = adminDeleteUserAchievementRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteUserAchievement` mutation requires an argument of type `AdminDeleteUserAchievementVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteUserAchievementVariables {
  userId: string;
  achievementKey: string;
}
```
### Return Type
Recall that executing the `AdminDeleteUserAchievement` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteUserAchievementData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteUserAchievementData {
  userAchievement_delete?: UserAchievement_Key | null;
}
```
### Using `AdminDeleteUserAchievement`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserAchievement, AdminDeleteUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminDeleteUserAchievement` mutation requires an argument of type `AdminDeleteUserAchievementVariables`:
const adminDeleteUserAchievementVars: AdminDeleteUserAchievementVariables = {
  userId: ..., 
  achievementKey: ..., 
};

// Call the `adminDeleteUserAchievement()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteUserAchievement(adminDeleteUserAchievementVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteUserAchievement({ userId: ..., achievementKey: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteUserAchievement(dataConnect, adminDeleteUserAchievementVars);

console.log(data.userAchievement_delete);

// Or, you can use the `Promise` API.
adminDeleteUserAchievement(adminDeleteUserAchievementVars).then((response) => {
  const data = response.data;
  console.log(data.userAchievement_delete);
});
```

### Using `AdminDeleteUserAchievement`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserAchievementRef, AdminDeleteUserAchievementVariables } from '@smartstudy/dataconnect-client-generated';

// The `AdminDeleteUserAchievement` mutation requires an argument of type `AdminDeleteUserAchievementVariables`:
const adminDeleteUserAchievementVars: AdminDeleteUserAchievementVariables = {
  userId: ..., 
  achievementKey: ..., 
};

// Call the `adminDeleteUserAchievementRef()` function to get a reference to the mutation.
const ref = adminDeleteUserAchievementRef(adminDeleteUserAchievementVars);
// Variables can be defined inline as well.
const ref = adminDeleteUserAchievementRef({ userId: ..., achievementKey: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteUserAchievementRef(dataConnect, adminDeleteUserAchievementVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userAchievement_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userAchievement_delete);
});
```

## UpdateMyTopicReview
You can execute the `UpdateMyTopicReview` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [client/index.d.ts](./index.d.ts):
```typescript
updateMyTopicReview(vars: UpdateMyTopicReviewVariables): MutationPromise<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;

interface UpdateMyTopicReviewRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyTopicReviewVariables): MutationRef<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
}
export const updateMyTopicReviewRef: UpdateMyTopicReviewRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyTopicReview(dc: DataConnect, vars: UpdateMyTopicReviewVariables): MutationPromise<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;

interface UpdateMyTopicReviewRef {
  ...
  (dc: DataConnect, vars: UpdateMyTopicReviewVariables): MutationRef<UpdateMyTopicReviewData, UpdateMyTopicReviewVariables>;
}
export const updateMyTopicReviewRef: UpdateMyTopicReviewRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyTopicReviewRef:
```typescript
const name = updateMyTopicReviewRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyTopicReview` mutation requires an argument of type `UpdateMyTopicReviewVariables`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyTopicReviewVariables {
  id: UUIDString;
  reviewStage: number;
  lastReviewedAt: TimestampString;
  nextReviewAt?: TimestampString | null;
  status: TopicStatus;
}
```
### Return Type
Recall that executing the `UpdateMyTopicReview` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyTopicReviewData`, which is defined in [client/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyTopicReviewData {
  topic_update?: Topic_Key | null;
}
```
### Using `UpdateMyTopicReview`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyTopicReview, UpdateMyTopicReviewVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyTopicReview` mutation requires an argument of type `UpdateMyTopicReviewVariables`:
const updateMyTopicReviewVars: UpdateMyTopicReviewVariables = {
  id: ..., 
  reviewStage: ..., 
  lastReviewedAt: ..., 
  nextReviewAt: ..., // optional
  status: ..., 
};

// Call the `updateMyTopicReview()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyTopicReview(updateMyTopicReviewVars);
// Variables can be defined inline as well.
const { data } = await updateMyTopicReview({ id: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyTopicReview(dataConnect, updateMyTopicReviewVars);

console.log(data.topic_update);

// Or, you can use the `Promise` API.
updateMyTopicReview(updateMyTopicReviewVars).then((response) => {
  const data = response.data;
  console.log(data.topic_update);
});
```

### Using `UpdateMyTopicReview`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyTopicReviewRef, UpdateMyTopicReviewVariables } from '@smartstudy/dataconnect-client-generated';

// The `UpdateMyTopicReview` mutation requires an argument of type `UpdateMyTopicReviewVariables`:
const updateMyTopicReviewVars: UpdateMyTopicReviewVariables = {
  id: ..., 
  reviewStage: ..., 
  lastReviewedAt: ..., 
  nextReviewAt: ..., // optional
  status: ..., 
};

// Call the `updateMyTopicReviewRef()` function to get a reference to the mutation.
const ref = updateMyTopicReviewRef(updateMyTopicReviewVars);
// Variables can be defined inline as well.
const ref = updateMyTopicReviewRef({ id: ..., reviewStage: ..., lastReviewedAt: ..., nextReviewAt: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyTopicReviewRef(dataConnect, updateMyTopicReviewVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.topic_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.topic_update);
});
```

